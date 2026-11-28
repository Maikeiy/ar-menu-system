#!/usr/bin/env node
// Checks every dish's .glb against config/menu.json before you upload or demo.
// Usage (from the project folder):  node tools/check-models.js [maxMB]
// For each dish it reports: file found, file size vs budget, real-world size in cm,
// the size you promised in portionInfo, and the "scale" value to put in menu.json if they differ.
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const menu = JSON.parse(fs.readFileSync(path.join(root, "config", "menu.json"), "utf8"));
const maxMB = parseFloat(process.argv[2]) || 2.7; // from NFR2: 3 s on 4G minus ~1.1 MB of app code

function readGlb(buf) {
  if (buf.length < 20 || buf.readUInt32LE(0) !== 0x46546c67) throw new Error("not a binary .glb file");
  const jsonLen = buf.readUInt32LE(12);
  if (buf.readUInt32LE(16) !== 0x4e4f534a) throw new Error("missing JSON chunk");
  return JSON.parse(buf.slice(20, 20 + jsonLen).toString("utf8"));
}

// 4x4 matrices, column-major as in glTF
const I = () => [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
function mul(a, b) { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c*4+r] += a[k*4+r] * b[c*4+k]; return o; }
function trs(n) {
  if (n.matrix) return n.matrix.slice();
  const t = n.translation || [0,0,0], q = n.rotation || [0,0,0,1], s = n.scale || [1,1,1];
  const [x,y,z,w] = q;
  const r = [1-2*(y*y+z*z), 2*(x*y+z*w), 2*(x*z-y*w), 0,  2*(x*y-z*w), 1-2*(x*x+z*z), 2*(y*z+x*w), 0,  2*(x*z+y*w), 2*(y*z-x*w), 1-2*(x*x+y*y), 0,  0,0,0,1];
  r[0]*=s[0]; r[1]*=s[0]; r[2]*=s[0]; r[4]*=s[1]; r[5]*=s[1]; r[6]*=s[1]; r[8]*=s[2]; r[9]*=s[2]; r[10]*=s[2];
  r[12]=t[0]; r[13]=t[1]; r[14]=t[2];
  return r;
}
const apply = (m, p) => [m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12], m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13], m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]];

function measure(gltf) {
  const min = [Infinity,Infinity,Infinity], max = [-Infinity,-Infinity,-Infinity];
  let tris = 0, anyMesh = false;
  const nodes = gltf.nodes || [];
  const scene = (gltf.scenes || [])[gltf.scene || 0];
  const roots = scene ? scene.nodes : nodes.map((_, i) => i);
  function walk(i, parent) {
    const n = nodes[i]; const m = mul(parent, trs(n));
    if (n.mesh !== undefined) {
      for (const prim of gltf.meshes[n.mesh].primitives) {
        const acc = gltf.accessors[prim.attributes.POSITION];
        if (!acc || !acc.min || !acc.max) continue;
        anyMesh = true;
        for (let c = 0; c < 8; c++) {
          const p = apply(m, [c & 1 ? acc.max[0] : acc.min[0], c & 2 ? acc.max[1] : acc.min[1], c & 4 ? acc.max[2] : acc.min[2]]);
          for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); }
        }
        tris += prim.indices !== undefined ? gltf.accessors[prim.indices].count / 3 : acc.count / 3;
      }
    }
    (n.children || []).forEach((c) => walk(c, m));
  }
  roots.forEach((r) => walk(r, I()));
  return { min, max, tris, anyMesh };
}

function expectedCm(portion) {
  const all = [...String(portion).matchAll(/(\d+(?:\.\d+)?)\s*cm/gi)];
  return all.length ? parseFloat(all[all.length - 1][1]) : null;
}

let problems = 0;
console.log(`Model check (budget ${maxMB} MB per file)\n`);
for (const dish of menu.dishes) {
  const file = path.join(root, dish.modelUrl);
  const head = `${dish.id.padEnd(14)} ${dish.name}`;
  if (!fs.existsSync(file)) { console.log(`MISSING  ${head}\n         expected at ${dish.modelUrl} (preview model will be used)\n`); problems++; continue; }
  const buf = fs.readFileSync(file);
  const mb = buf.length / 1048576;
  const lines = [];
  let status = "OK     ";
  try {
    const g = readGlb(buf);
    const m = measure(g);
    if (!m.anyMesh) throw new Error("no mesh found in file");
    const dx = (m.max[0]-m.min[0])*100, dy = (m.max[1]-m.min[1])*100, dz = (m.max[2]-m.min[2])*100;
    const horiz = Math.max(dx, dz);
    lines.push(`size ${dx.toFixed(1)} x ${dy.toFixed(1)} x ${dz.toFixed(1)} cm (W x H x D), about ${Math.round(m.tris).toLocaleString()} triangles, ${mb.toFixed(2)} MB`);
    if (mb > maxMB) { status = "WARN   "; lines.push(`file is over the ${maxMB} MB budget: reduce triangles and shrink textures (see MODEL_GUIDE.md)`); }
    const want = expectedCm(dish.portionInfo);
    if (want) {
      const ratio = want / horiz;
      if (ratio < 0.85 || ratio > 1.15) {
        status = "WARN   ";
        const base = String(dish.scale || "1 1 1").trim().split(/\s+/).map(Number);
        const f = (v) => +(v * ratio).toFixed(4);
        lines.push(`menu.json says ${want} cm but the model is ${horiz.toFixed(1)} cm wide. Set "scale": "${f(base[0])} ${f(base[1])} ${f(base[2])}" for the in-page view. The Place on table mode uses the file's own size, so also re-export or rescale the model to ${want} cm in your 3D app`);
      } else lines.push(`matches the ${want} cm in portionInfo`);
    }
  } catch (e) { status = "ERROR  "; lines.push(e.message); }
  if (status !== "OK     ") problems++;
  console.log(`${status}  ${head}\n         ${lines.join("\n         ")}\n`);
}
console.log(problems ? `${problems} dish(es) need attention.` : "All models look good.");
process.exit(problems ? 1 : 0);

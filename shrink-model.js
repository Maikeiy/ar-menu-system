#!/usr/bin/env node
// Shrinks a .glb without Blender: merges duplicate data, simplifies the mesh, resizes textures to JPEG.
// Usage: node shrink-model.js input.glb output.glb [targetMB=2] [textureSize=2048] [realWidthCm]
// realWidthCm: rescales the model so its widest horizontal side is this wide, with its base on the floor.
// Needs: npm i @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions sharp meshoptimizer
const fs = require("fs");
const sharp = require("sharp");
const { MeshoptSimplifier } = require("meshoptimizer");
const { NodeIO } = require("@gltf-transform/core");
const { ALL_EXTENSIONS } = require("@gltf-transform/extensions");
const { dedup, prune, weld, simplify, textureCompress, flatten, join, resample, metalRough, center, getBounds } = require("@gltf-transform/functions");

async function run(input, output, targetMB, texStart, widthCm) {
  await MeshoptSimplifier.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const mb = (f) => fs.statSync(f).size / 1048576;
  console.log(`Input: ${input} (${mb(input).toFixed(2)} MB)`);
  let best = null;
  // try progressively stronger settings until the file fits the target
  // try settings from least to most damaging; shrinking the mesh hurts looks less than shrinking textures
  const plans = [];
  for (const tex of [texStart, 1536, 1024, 768, 512]) for (const ratio of [1, 0.5, 0.25, 0.12, 0.06, 0.03]) plans.push({ tex, ratio });
  const damage = (p) => Math.log2(texStart / p.tex) + 0.5 * Math.log2(1 / p.ratio);
  plans.sort((x, y) => damage(x) - damage(y));
  for (const plan of plans) {
    const doc = await io.read(input);
    await doc.transform(
      metalRough(), dedup(), flatten(), join(), weld(),
      plan.ratio < 1 ? simplify({ simplifier: MeshoptSimplifier, ratio: plan.ratio, error: 0.01 }) : (d) => d,
      resample(), prune(), center({ pivot: "below" }),
      textureCompress({ encoder: sharp, targetFormat: "jpeg", resize: [plan.tex, plan.tex], quality: 82 })
    );
    if (widthCm) {
      const scene = doc.getRoot().listScenes()[0];
      const b = getBounds(scene);
      const w = Math.max(b.max[0] - b.min[0], b.max[2] - b.min[2]);
      const f = widthCm / 100 / w;
      const wrap = doc.createNode("real-size").setScale([f, f, f]);
      scene.listChildren().forEach((c) => { scene.removeChild(c); wrap.addChild(c); });
      scene.addChild(wrap);
    }
    await io.write(output, doc);
    const size = mb(output);
    let tris = 0;
    for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) tris += (p.getIndices() ? p.getIndices().getCount() : p.getAttribute("POSITION").getCount()) / 3;
    console.log(`  textures ${plan.tex}px, mesh x${plan.ratio}: ${size.toFixed(2)} MB, ${Math.round(tris).toLocaleString()} triangles`);
    best = { size, plan, tris };
    if (size <= targetMB) break;
  }
  console.log(best.size <= targetMB ? `Done: ${output} is ${best.size.toFixed(2)} MB` : `Could not reach ${targetMB} MB; smallest result is ${best.size.toFixed(2)} MB at ${output}`);
}
const [, , inp, out, t, tex, wcm] = process.argv;
if (!inp || !out) { console.log("Usage: node shrink-model.js input.glb output.glb [targetMB=2] [textureSize=2048]"); process.exit(1); }
run(inp, out, parseFloat(t) || 2, parseInt(tex) || 2048, parseFloat(wcm) || 0).catch((e) => { console.error("Failed:", e.message); process.exit(1); });

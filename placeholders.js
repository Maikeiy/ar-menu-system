// Procedural stand-in models, built in real-world metres from the dish portion sizes.
// They are shown only when a dish's .glb file is missing, so the demo never shows an empty scene.
window.Placeholders = (function () {
  function add(parent, tag, attrs) {
    const el = document.createElement(tag);
    Object.keys(attrs).forEach((k) => el.setAttribute(k, attrs[k]));
    parent.appendChild(el);
    return el;
  }

  const plate = (p, r, y) => add(p, "a-cylinder", { radius: r, height: 0.01, position: `0 ${y || 0.005} 0`, color: "#f1f5f9", roughness: 0.3 });
  const bowl = (p, r) => add(p, "a-sphere", {
    radius: r, "theta-start": 90, "theta-length": 90, position: `0 ${r} 0`,
    material: "color: #e2e8f0; roughness: 0.3; side: double"
  });

  const shapes = {
    // 18 cm ceramic bowl of braised beef
    bowl(p) {
      bowl(p, 0.09);
      add(p, "a-sphere", { radius: 0.082, scale: "1 0.4 1", position: "0 0.085 0", color: "#7c2d12", roughness: 0.6 });
      [[-0.03, 0.1, 0.02], [0.03, 0.1, -0.02], [0, 0.105, 0.04]].forEach((c, i) =>
        add(p, "a-box", { width: 0.035, height: 0.012, depth: 0.02, position: c.join(" "), rotation: `0 ${i * 50} 0`, color: "#9a3412" }));
    },
    // 22 cm bowl: quinoa, salmon fillet, avocado
    "bowl-salmon"(p) {
      bowl(p, 0.11);
      add(p, "a-sphere", { radius: 0.1, scale: "1 0.35 1", position: "0 0.105 0", color: "#fde68a", roughness: 0.9 });
      add(p, "a-box", { width: 0.09, height: 0.03, depth: 0.045, position: "0.01 0.125 0", rotation: "0 20 0", color: "#fb923c", roughness: 0.5 });
      add(p, "a-sphere", { radius: 0.025, scale: "1 0.6 1", position: "-0.05 0.115 0.04", color: "#84cc16" });
      add(p, "a-sphere", { radius: 0.02, scale: "1 0.6 1", position: "-0.04 0.115 -0.045", color: "#65a30d" });
    },
    // 26 cm plate: ribeye with sides
    steak(p) {
      plate(p, 0.13);
      add(p, "a-box", { width: 0.14, height: 0.03, depth: 0.09, position: "-0.01 0.025 0", rotation: "0 15 0", color: "#7c2d12", roughness: 0.7 });
      [-0.03, 0, 0.03].forEach((x) =>
        add(p, "a-box", { width: 0.006, height: 0.002, depth: 0.1, position: `${x - 0.01} 0.041 0`, rotation: "0 15 0", color: "#1c1917" }));
      add(p, "a-box", { width: 0.03, height: 0.012, depth: 0.025, position: "-0.01 0.047 0", color: "#fde047" });
      [[0.07, 0.025, 0.05, "#f97316"], [0.085, 0.025, 0.02, "#22c55e"], [0.06, 0.025, -0.05, "#f97316"]].forEach((s) =>
        add(p, "a-sphere", { radius: 0.017, position: `${s[0]} ${s[1]} ${s[2]}`, color: s[3] }));
    },
    // 16 cm dessert plate: three-layer slice
    cake(p) {
      plate(p, 0.08);
      const layers = [[0.01, "#3b1f12"], [0.04, "#7c4a2d"], [0.052, "#3b1f12"], [0.082, "#7c4a2d"], [0.094, "#3b1f12"]];
      layers.forEach((l, i) => {
        const h = i % 2 === 0 ? 0.03 : 0.012;
        const y = 0.01 + [0, 0.03, 0.042, 0.072, 0.084][i] + h / 2;
        add(p, "a-cylinder", { radius: 0.065, height: h, "theta-start": 0, "theta-length": 75, position: `0 ${y} 0`, material: `color: ${l[1]}; roughness: 0.6; side: double` });
      });
    },
    // 30 cm board: whole margherita
    pizza(p) {
      add(p, "a-cylinder", { radius: 0.15, height: 0.015, position: "0 0.0075 0", color: "#a16207", roughness: 0.8 });
      add(p, "a-cylinder", { radius: 0.13, height: 0.012, position: "0 0.021 0", color: "#fcd34d", roughness: 0.9 });
      add(p, "a-cylinder", { radius: 0.115, height: 0.004, position: "0 0.029 0", color: "#dc2626", roughness: 0.8 });
      [[0.05, 0.03], [-0.05, 0.04], [0.02, -0.06], [-0.07, -0.03], [0.07, -0.04], [0, 0.01]].forEach((c) =>
        add(p, "a-cylinder", { radius: 0.022, height: 0.006, position: `${c[0]} 0.033 ${c[1]}`, color: "#fffbeb", roughness: 0.6 }));
      [[0.02, 0.07], [-0.04, -0.07], [0.08, 0.0]].forEach((c) =>
        add(p, "a-sphere", { radius: 0.012, scale: "1.4 0.3 1", position: `${c[0]} 0.037 ${c[1]}`, color: "#15803d" }));
    }
  };

  function build(modelEl, shape) {
    clear(modelEl);
    (shapes[shape] || shapes.bowl)(modelEl);
  }

  function clear(modelEl) {
    while (modelEl.firstChild) modelEl.removeChild(modelEl.firstChild);
  }

  return { build, clear, shapes: Object.keys(shapes) };
})();

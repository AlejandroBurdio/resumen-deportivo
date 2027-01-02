/* Suelos que avanzan bajo los pies y la piscina. */
import * as V from "three";
const v = (x = 0, y = 0, z = 0) => new V.Vector3(x, y, z), ss = (a, b, x) => {
  x = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
export const LARGO = 2.9;
const az = (s) => () => (s = s * 16807 % 2147483647) / 2147483647, mt = (color, r = 0.9, o = {}) => new V.MeshStandardMaterial({ color, roughness: r, ...o });
const lienzo = (w, h, f, rep = 1) => {
  const k = document.createElement("canvas");
  k.width = w;
  k.height = h;
  f(k.getContext("2d"), w, h);
  const t = new V.CanvasTexture(k);
  t.colorSpace = V.SRGBColorSpace;
  t.wrapS = t.wrapT = V.RepeatWrapping;
  t.repeat.set(1, rep);
  t.anisotropy = 8;
  return t;
};
const grano = (x, w, h, n, cs, r0, r1, s = 5) => {
  const a = az(s);
  for (let i = 0; i < n; i++) {
    x.fillStyle = cs[a() * cs.length | 0];
    const r = r0 + a() * (r1 - r0), X = a() * w, Y = a() * h;
    for (const d of [0, h, -h]) {
      x.beginPath();
      x.ellipse(X, Y + d, r, r * (0.6 + a() * 0.4), a() * 3, 0, 7);
      x.fill();
    }
  }
};
const SU = {
  pista: { w: 1.5, t: ["#b5402c", (x, w, h) => {
    x.fillStyle = "#b9432e";
    x.fillRect(0, 0, w, h);
    grano(x, w, h, 5200, ["#9d3423", "#cf5a41", "#a83a27", "#8d2d1e"], 0.6, 1.8);
    x.fillStyle = "#f6efe2";
    for (const u of [0.04, 0.5, 0.94]) x.fillRect(u * w, 0, w * 0.022, h);
    x.globalAlpha = 0.9;
    x.fillRect(0.5 * w, h * 0.5, w * 0.46, h * 0.012);
  }], lado: "#7d2a1c" },
  paseo: { w: 1.6, t: ["", (x, w, h) => {
    x.fillStyle = "#6fa75a";
    x.fillRect(0, 0, w, h);
    grano(x, w, h, 2600, ["#5f9850", "#82b866", "#558a47"], 1, 3.4);
    x.fillStyle = "#e6d3ae";
    x.fillRect(w * 0.2, 0, w * 0.6, h);
    x.save();
    x.beginPath();
    x.rect(w * 0.2, 0, w * 0.6, h);
    x.clip();
    grano(x, w, h, 2600, ["#d8c298", "#efe0c0", "#ccb48a"], 0.8, 2.4, 9);
    x.restore();
    x.fillStyle = "#cfc7b8";
    x.fillRect(w * 0.185, 0, w * 0.025, h);
    x.fillRect(w * 0.79, 0, w * 0.025, h);
    x.fillStyle = "rgba(90,80,60,.35)";
    for (let i = 0; i < 8; i++) {
      x.fillRect(w * 0.185, i * h / 8, w * 0.025, 2);
      x.fillRect(w * 0.79, i * h / 8, w * 0.025, 2);
    }
  }], lado: "#8a6a45" },
  monte: { w: 1.6, t: ["", (x, w, h) => {
    x.fillStyle = "#76915a";
    x.fillRect(0, 0, w, h);
    grano(x, w, h, 2600, ["#67834c", "#86a268", "#5b7644"], 1, 4);
    const a = az(3);
    x.fillStyle = "#b08a5c";
    x.beginPath();
    const b = [];
    for (let i = 0; i <= 16; i++) b.push([0.2 + 0.05 * Math.sin(i / 16 * 6.283 * 2) + 0.02 * Math.sin(i / 16 * 6.283 * 5), i / 16 * h]);
    b.forEach(([u, y]) => x.lineTo(u * w, y));
    [...b].reverse().forEach(([u, y], i) => x.lineTo((1 - u + 0.03 * Math.sin(i / 16 * 6.283 * 3)) * w, y));
    x.fill();
    x.save();
    x.clip();
    grano(x, w, h, 1500, ["#9c7749", "#c29c6c", "#8d6a40"], 1, 4, 11);
    grano(x, w, h, 130, ["#cfc5b2", "#a89c88", "#877c6b"], 3, 8, 17);
    x.restore();
  }], lado: "#7a5a38" },
  asfalto: { w: 1.6, t: ["", (x, w, h) => {
    x.fillStyle = "#4b4d55";
    x.fillRect(0, 0, w, h);
    grano(x, w, h, 6e3, ["#40424a", "#5a5c65", "#53555e", "#3a3c43"], 0.5, 1.5);
    x.fillStyle = "#f6efe2";
    x.fillRect(w * 0.06, 0, w * 0.03, h);
    for (const k of [0, 0.5]) x.fillRect(w * 0.86, h * (k + 0.06), w * 0.035, h * 0.24);
  }], lado: "#33343a" },
  nieve: { w: 1.9, t: ["", (x, w, h) => {
    x.fillStyle = "#f4f8fc";
    x.fillRect(0, 0, w, h);
    grano(x, w, h, 2400, ["#e6eef6", "#ffffff", "#dfe9f3"], 1, 5);
    x.fillStyle = "rgba(150,180,210,.22)";
    for (let i = 0; i < 44; i++) x.fillRect(i * w / 44, 0, w / 130, h);
  }], lado: "#cfdeea" }
};
function arbol(a, pino) {
  const g = new V.Group(), h = 0.75 + a() * 0.45, tr = new V.Mesh(new V.CylinderGeometry(0.022, 0.035, h * 0.5, 7), mt("#7a5535"));
  tr.position.y = h * 0.25;
  g.add(tr);
  const ve = ["#3f7a4c", "#4d8c55", "#36694a"][a() * 3 | 0], m = mt(ve, 0.9, { flatShading: true });
  if (pino) for (let i = 0; i < 3; i++) {
    const c = new V.Mesh(new V.ConeGeometry(0.25 - 0.06 * i, h * 0.42, 8), m);
    c.position.y = h * (0.42 + 0.23 * i);
    c.rotation.y = a() * 3;
    g.add(c);
  }
  else for (let i = 0; i < 4; i++) {
    const c = new V.Mesh(new V.IcosahedronGeometry(0.15 + a() * 0.07, 1), m);
    c.position.set((a() - 0.5) * 0.2, h * 0.62 + i * 0.07, (a() - 0.5) * 0.2);
    g.add(c);
  }
  return g;
}
function roca(a, r) {
  const g = new V.IcosahedronGeometry(r, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.22 * Math.sin(x * 40 / r * 0.1 + a.s) + 0.18 * Math.sin(y * 53 / r * 0.1 + 2) + 0.1 * Math.sin(z * 61 / r * 0.1);
    p.setXYZ(i, x * k, y * k * 0.62, z * k);
  }
  g.computeVertexNormals();
  return new V.Mesh(g, mt(["#9a9184", "#857c70", "#aaa295"][r * 1e3 % 3 | 0], 0.95, { flatShading: true }));
}
const mata = (a) => {
  const g = new V.Group(), m = mt("#7fae55", 0.9, { side: V.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const c = new V.Mesh(new V.ConeGeometry(8e-3, 0.08 + a() * 0.06, 4), m);
    c.position.set((a() - 0.5) * 0.06, 0.04, (a() - 0.5) * 0.06);
    c.rotation.set((a() - 0.5) * 0.7, 0, (a() - 0.5) * 0.7);
    g.add(c);
  }
  return g;
};
export function camino(tipo, pend = 0, gr = 0.06) {
  const S = SU[tipo], g = new V.Group(), tx = lienzo(512, 1024, S.t[1], 1), w = S.w, tan = Math.tan(pend), N = 1, pr = new V.BufferGeometry(), y0 = -LARGO / 2 * tan - gr, z = LARGO / 2, x = w / 2, ya = -z * tan, yb = z * tan, P = [], U = [], I = [], q = (a2, b, c, d, u) => {
    const k = P.length / 3;
    P.push(...a2, ...b, ...c, ...d);
    U.push(...u);
    I.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  q([-x, ya, -z], [-x, yb, z], [x, yb, z], [x, ya, -z], [0, 0, 0, 1, 1, 1, 1, 0]);
  pr.setAttribute("position", new V.Float32BufferAttribute(P, 3));
  pr.setAttribute("uv", new V.Float32BufferAttribute(U, 2));
  pr.setIndex(I);
  pr.computeVertexNormals();
  const sup = new V.Mesh(pr, new V.MeshStandardMaterial({ map: tx, roughness: 0.92 }));
  sup.receiveShadow = true;
  g.add(sup);
  {
    const P2 = [], I2 = [], c = (a2, b2, c2, d) => {
      const k = P2.length / 3;
      P2.push(...a2, ...b2, ...c2, ...d);
      I2.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
    c([x, ya, -z], [x, yb, z], [x, y0, z], [x, y0, -z]);
    c([-x, yb, z], [-x, ya, -z], [-x, y0, -z], [-x, y0, z]);
    c([x, yb, z], [-x, yb, z], [-x, y0, z], [x, y0, z]);
    c([-x, ya, -z], [x, ya, -z], [x, y0, -z], [-x, y0, -z]);
    const b = new V.BufferGeometry();
    b.setAttribute("position", new V.Float32BufferAttribute(P2, 3));
    b.setIndex(I2);
    b.computeVertexNormals();
    const o = new V.Mesh(b, mt(S.lado));
    o.castShadow = o.receiveShadow = true;
    g.add(o);
  }
  const a = az(tipo.length * 97 + 13);
  a.s = 3;
  const co = [];
  const po = (o, x2, z2, y = 0) => {
    o.traverse((m) => {
      if (m.isMesh) m.castShadow = m.receiveShadow = true;
    });
    g.add(o);
    co.push({ o, x: x2, z: z2, y });
  };
  if (tipo === "paseo") {
    for (let i = 0; i < 3; i++) po(arbol(a, 0), 0.68, i * LARGO / 3 + 0.3);
    for (let i = 0; i < 9; i++) po(mata(a), (i % 2 ? 1 : -1) * (0.58 + a() * 0.16), a() * LARGO);
    {
      const f = new V.Group(), p = new V.Mesh(new V.CylinderGeometry(0.012, 0.018, 1.5, 8), mt("#2a2d33", 0.5));
      p.position.y = 0.75;
      const l = new V.Mesh(new V.SphereGeometry(0.07, 16, 12), mt("#fff2cf", 0.4, { emissive: "#ffe2a0", emissiveIntensity: 0.35 }));
      l.position.y = 1.54;
      f.add(p, l);
      po(f, 0.64, LARGO * 0.5);
    }
  }
  if (tipo === "monte") {
    for (let i = 0; i < 4; i++) po(arbol(a, 1), 0.62 + a() * 0.08, i * LARGO / 4 + a() * 0.3);
    for (let i = 0; i < 7; i++) po(roca(a, 0.05 + a() * 0.09), (i % 2 ? 1 : -1) * (0.55 + a() * 0.14), i * LARGO / 7 + a() * 0.2);
    for (let i = 0; i < 10; i++) po(mata(a), (i % 2 ? 1 : -1) * (0.52 + a() * 0.2), a() * LARGO);
  }
  if (tipo === "nieve") {
    for (let i = 0; i < 3; i++) po(arbol(a, 1), 0.86, i * LARGO / 3 + 0.2);
    for (let i = 0; i < 2; i++) {
      const f = new V.Group(), c = i ? "#1d4fd0" : "#d8262c", p = new V.Mesh(new V.CylinderGeometry(0.013, 0.013, 0.95, 8), mt(c, 0.5)), b = new V.Mesh(new V.BoxGeometry(0.26, 0.2, 6e-3), mt(c, 0.7));
      p.position.y = 0.47;
      b.position.set(0.13, 0.8, 0);
      f.add(p, b);
      po(f, i ? 0.5 : 0.62, i * LARGO / 2 + 0.4);
    }
  }
  if (tipo === "asfalto") {
    for (let i = 0; i < 2; i++) {
      const f = new V.Group(), p = new V.Mesh(new V.BoxGeometry(0.05, 0.42, 0.05), mt("#f6efe2", 0.6)), q2 = new V.Mesh(new V.BoxGeometry(0.054, 0.09, 0.054), mt("#d8321f", 0.6));
      p.position.y = 0.21;
      q2.position.y = 0.33;
      f.add(p, q2);
      po(f, 0.73, i * LARGO / 2);
    }
  }
  if (tipo === "pista") for (let i = 0; i < 2; i++) {
    const f = new V.Group(), c = new V.Mesh(new V.ConeGeometry(0.06, 0.18, 16), mt("#f39a1e", 0.6)), b = new V.Mesh(new V.BoxGeometry(0.15, 0.012, 0.15), mt("#f39a1e", 0.6));
    c.position.y = 0.095;
    b.position.y = 6e-3;
    f.add(c, b);
    po(f, 0.69, i * LARGO / 2 + 0.5);
  }
  return { g, pon(s) {
    tx.offset.y = s / LARGO % 1;
    for (const c of co) {
      const z2 = ((c.z - s) % LARGO + LARGO) % LARGO - LARGO / 2, k = ss(LARGO / 2 - 0.02, LARGO / 2 - 0.3, Math.abs(z2));
      c.o.position.set(c.x, z2 * tan - 4e-3, z2);
      c.o.scale.setScalar(Math.max(1e-3, k));
    }
  } };
}
export const HONDO = 0.62;
export function piscina() {
  const g = new V.Group(), w = 1.6, L = LARGO, NX = 26, NZ = 64, ge = new V.PlaneGeometry(w, L, NX, NZ).rotateX(-Math.PI / 2), agua = new V.MeshPhysicalMaterial({ color: "#1ea7c9", roughness: 0.06, transparent: true, opacity: 0.58, clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false }), sup = new V.Mesh(ge, agua), p = ge.attributes.position;
  sup.renderOrder = 3;
  g.add(sup);
  const tx = lienzo(512, 1024, (x, w2, h) => {
    x.fillStyle = "#9fdcea";
    x.fillRect(0, 0, w2, h);
    const a = az(4);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 16; j++) {
      x.fillStyle = `rgba(${40 + a() * 40 | 0},${150 + a() * 40 | 0},200,${0.08 + a() * 0.16})`;
      x.fillRect(i * 64 + 2, j * 64 + 2, 60, 60);
    }
    x.fillStyle = "#17507a";
    x.fillRect(w2 * 0.42, 0, w2 * 0.16, h);
  }), fo = new V.Mesh(new V.PlaneGeometry(w, L).rotateX(-Math.PI / 2), mt("#ffffff", 0.7, { map: tx }));
  fo.position.y = -HONDO + 3e-3;
  fo.receiveShadow = true;
  g.add(fo);
  const ba = new V.Mesh(new V.BoxGeometry(w, 0.05, L), mt("#e8f1f2", 0.7));
  ba.position.y = -HONDO - 0.025;
  ba.castShadow = ba.receiveShadow = true;
  g.add(ba);
  const pm = new V.MeshPhysicalMaterial({ color: "#49c0da", roughness: 0.1, transparent: true, opacity: 0.3, side: V.DoubleSide, depthWrite: false }), pa = [[0, 1], [0, -1], [1, 1], [1, -1]].map(([ej, s]) => {
    const n = ej ? NX : NZ, b = new V.BufferGeometry(), P = new Float32Array((n + 1) * 6), I = [];
    for (let i = 0; i < n; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    b.setAttribute("position", new V.BufferAttribute(P, 3));
    b.setIndex(I);
    const o = new V.Mesh(b, pm);
    o.renderOrder = 2;
    o.frustumCulled = false;
    g.add(o);
    return { ej, s, n, b, P };
  });
  const co = [];
  for (const x of [0.72]) for (let i = 0; i < 34; i++) {
    const o = new V.Mesh(new V.CylinderGeometry(0.032, 0.032, 0.07, 12).rotateX(Math.PI / 2), mt(i % 4 < 2 ? "#e23a2a" : "#f8f3ea", 0.45));
    o.castShadow = true;
    g.add(o);
    co.push({ o, x, z: i * LARGO / 34 });
  }
  const go = Array.from({ length: 60 }, (_, i) => {
    const o = new V.Mesh(new V.SphereGeometry(6e-3 + i % 5 * 22e-4, 6, 5), mt("#ffffff", 0.3, { transparent: true, opacity: 0.9 }));
    g.add(o);
    return o;
  });
  const ola = (x, z, t, s) => {
    const Z = z + s, k = 6.2832 / LARGO;
    return 0.01 * Math.sin(Z * k * 3 + x * 2.1 + t * 1.3) + 7e-3 * Math.sin(Z * k * 5 - x * 4 + t * 2.1) + 5e-3 * Math.sin(x * 9 + t * 2.7);
  };
  return { g, pon(t, s, sal) {
    const h = (x, z) => {
      let y = ola(x, z, t, s);
      y += 0.018 * Math.exp(-((z - 0.95) ** 2) * 9 - x * x * 5);
      if (z < -0.6) y += 0.014 * Math.sin(z * 19 + t * 16) * Math.exp(-x * x * 16) * ss(-0.6, -0.85, z);
      return y;
    };
    for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i), p.getZ(i)));
    p.needsUpdate = true;
    ge.computeVertexNormals();
    for (const { ej, s: q, n, b, P } of pa) {
      for (let i = 0; i <= n; i++) {
        const x = ej ? (i / n - 0.5) * w : q * w / 2, z = ej ? q * L / 2 : (i / n - 0.5) * L;
        P.set([x, h(x, z), z, x, -HONDO, z], i * 6);
      }
      b.attributes.position.needsUpdate = true;
    }
    tx.offset.y = s / LARGO % 1;
    for (const c of co) {
      const z = ((c.z - s) % LARGO + LARGO) % LARGO - LARGO / 2;
      c.o.position.set(c.x, h(c.x, z) + 5e-3, z);
      c.o.visible = Math.abs(z) < LARGO / 2 - 0.03;
    }
    go.forEach((o, i) => {
      const e = sal[i % sal.length], a = e.t - i % 7 * 0.012, r = az(i * 7919 + 11);
      if (a < 0 || a > 0.42 || !e.f) {
        o.visible = false;
        return;
      }
      o.visible = true;
      const an = r() * 6.28, ve = 0.2 + r() * 0.55;
      o.position.set(e.x + Math.cos(an) * ve * a * 0.6, 0.01 + (1 + r() * 0.9) * e.f * a - 4.9 * a * a, e.z + Math.sin(an) * ve * a * 0.6 - 0.3 * a);
      if (o.position.y < -0.01) o.visible = false;
    });
  } };
}

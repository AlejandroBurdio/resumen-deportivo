/* Remo, raqueta, fútbol, esquí, yoga, boxeo, baile y la figura neutra, con su material. */
import { CLIPS } from "./biblioteca.js";
import * as V from "three";
import { clip, postura, fk } from "./clips.js";
import { hombro } from "./libre.js";
import { mano, agarra, ciclo, ss, rx, ry, rz, mod, pisada } from "./aire.js";
const v = (x = 0, y = 0, z = 0) => new V.Vector3(x, y, z), PI = Math.PI, mt = (c, r = 0.6, m = 0, o = {}) => new V.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o }), tu = (g, a, b, r, m, r2 = r) => {
  const d = b.clone().sub(a), c = new V.Mesh(new V.CylinderGeometry(r2, r, 1, 20), m);
  c.userData = { pon(a2, b2) {
    const d2 = b2.clone().sub(a2);
    c.position.copy(a2).addScaledVector(d2, 0.5);
    c.scale.y = d2.length();
    c.quaternion.setFromUnitVectors(v(0, 1, 0), d2.normalize());
  } };
  c.userData.pon(a, b);
  c.castShadow = c.receiveShadow = true;
  g.add(c);
  return c;
}, cj = (g, w, h, d, m, x = 0, y = 0, z = 0) => {
  const o = new V.Mesh(new V.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  g.add(o);
  return o;
};
export function losa(w, l, c, lado, pinta) {
  const g = new V.Group();
  let m = mt(c, 0.9);
  if (pinta) {
    const k = document.createElement("canvas");
    k.width = 512;
    k.height = Math.round(512 * l / w);
    const x = k.getContext("2d");
    x.fillStyle = c;
    x.fillRect(0, 0, k.width, k.height);
    pinta(x, k.width, k.height);
    const t = new V.CanvasTexture(k);
    t.colorSpace = V.SRGBColorSpace;
    t.anisotropy = 8;
    m = mt("#fff", 0.9, 0, { map: t });
  }
  const s = mt(lado, 0.9), o = new V.Mesh(new V.BoxGeometry(w, 0.06, l), [s, s, m, s, s, s]);
  o.position.y = -0.03;
  o.receiveShadow = o.castShadow = true;
  g.add(o);
  return { g, pon() {
  } };
}
export const LOSAS = { gomas: () => losa(1.5, 2.9, "#2b2d34", "#1a1b20"), cesped: () => losa(2.2, 2.4, "#4f9a4a", "#6b4b2c", (x, w, h) => {
  for (let i = 0; i < 6; i += 2) {
    x.fillStyle = "#5aa855";
    x.fillRect(0, i * h / 6, w, h / 6);
  }
  x.strokeStyle = "#f6f3ea";
  x.lineWidth = 10;
  x.beginPath();
  x.arc(w / 2, h * 1.02, w * 0.42, 0, 7);
  x.stroke();
}), cancha: () => losa(2.3, 2.6, "#2765b5", "#173f74", (x, w, h) => {
  x.fillStyle = "#f6f3ea";
  x.fillRect(w * 0.07, 0, 9, h);
  x.fillRect(w * 0.07, h * 0.9, w * 0.93, 9);
}), estera: () => {
  const a = losa(2.5, 1.7, "#e9d9c0", "#c2ab88"), m = new V.Mesh(new V.BoxGeometry(2.1, 0.012, 0.72), mt("#6d4bb0", 0.95));
  m.position.y = 6e-3;
  m.receiveShadow = true;
  a.g.add(m);
  return a;
}, ring: () => losa(2.1, 2.3, "#e8e6e0", "#1c3f8f", (x, w, h) => {
  x.strokeStyle = "#c8342a";
  x.lineWidth = 26;
  x.strokeRect(40, 40, w - 80, h - 80);
}), disco: () => losa(2.2, 2.2, "#2a2140", "#1b1530", (x, w, h) => {
  const c = ["#ff5d8f", "#ffc53d", "#35c2e0", "#7c5cff", "#45d08a"];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) {
    x.fillStyle = c[(i * 2 + j * 3) % 5];
    x.fillRect(i * w / 6 + 5, j * h / 6 + 5, w / 6 - 10, h / 6 - 10);
  }
}), suelo: () => losa(2.1, 2.1, "#d9d3c6", "#a59d8c") };
export function remo(P) {
  const { M, R0, LT, LC, LU, LF } = P, som = hombro(P), T = 2.5, F = 0.62, ya = 0.3, LB = (LU + LF) * 0.985, yh = M ? 0.465 : 0.455, hT = v().subVectors(R0.thigh_l.p, R0.pelvis.p), leg = LT + LC;
  const fq = rx(-0.72), an = v(M ? 0.1 : 0.09, ya, F), z1 = F - Math.sqrt((leg * 0.972) ** 2 - (yh - ya) ** 2), z0 = F - (M ? 0.4 : 0.42);
  return { T, pose(t) {
    const f = mod(t / T, 1), l = ss(0, 0.27, f) * (1 - ss(0.6, 1, f)), b = ss(0.1, 0.34, f) * (1 - ss(0.5, 0.72, f)), a = ss(0.2, 0.37, f) * (1 - ss(0.4, 0.56, f)), e = ss(0, 0.05, f) * ss(0.38, 0.3, f), to = 0.62 - 1.02 * b, pe = 0.3 - 0.52 * b, hz = z0 + (z1 - z0) * l, ca = v(0, yh, hz).sub(v(0, hT.y, hT.z).applyQuaternion(rx(pe))), cv = [0.24 - 0.4 * a - 0.06 * b, 0.03], So = som(pe, to, cv), q = { ca, pe, to, cb: 0.1 - 0.3 * b, cv, ci: 1, pul: 0.2, res: 1 - b, lo: 0.1 * (1 - b) }, S = v(So.x, So.y, So.z).add(ca), xg = M ? 0.2 : 0.17, ob = v(xg, 0.86, F + 0.55), d = ob.clone().sub(S);
    d.normalize();
    const re = S.clone().addScaledVector(d, LB), fi = v(xg, S.y - (M ? 0.2 : 0.17), S.z + (M ? 0.21 : 0.18)), p = re.lerp(fi, a), w = p.y;
    let c;
    for (const [L, s] of [["_l", 1], ["_r", -1]]) {
      const W = v(s * p.x, p.y, p.z), dir = v(-s * 0.08, -0.1 - 0.12 * a, 1).normalize(), pal = v(0, -1, -0.1);
      q["m" + L] = { p: W, q: mano(P, s, dir, pal) };
      q["co" + L] = v(s * 0.55, -0.75 + 0.25 * a, -0.35);
      const pn = pal.clone().addScaledVector(dir, -pal.dot(dir)).normalize();
      c = W.clone().addScaledVector(dir, 0.088 * (M ? 1 : 0.86)).addScaledVector(pn, 0.031 * (M ? 1 : 0.88));
      q["f" + L] = { an: v(s * an.x, an.y + 0.05 * (1 - l), an.z - 0.03 * (1 - l)), q: rz(0).multiply(rx(-0.72 + 0.5 * (1 - l))), qb: fq };
      q["ro" + L] = v(s * 0.12, 1, 0.1);
    }
    return { q, giro: 0, flex: 0, base: "gomas", s: 0, remo: { z: hz, c, f: t * 2 * PI * 1.1 + 1.6 * l, ya, F, yh }, giroY: 1.2 };
  } };
}
export function maquina(P, col) {
  const g = new V.Group(), F = 0.62, al = mt("#c9ccd2", 0.35, 0.85), ne = mt("#1b1c21", 0.6), ro = mt(col, 0.45);
  cj(g, 0.055, 0.075, 1.75, al, 0, 0.285, -0.2);
  cj(g, 0.5, 0.035, 0.06, ne, 0, 0.02, -1.02);
  tu(g, v(0, 0.02, -1.02), v(0, 0.27, -1.02), 0.022, ne);
  cj(g, 0.56, 0.035, 0.06, ne, 0, 0.02, 1.15);
  tu(g, v(0, 0.03, 1.15), v(0, 0.36, 1.1), 0.03, ne);
  cj(g, 0.07, 0.1, 0.62, ne, 0, 0.34, 0.95);
  const vo = new V.Group();
  vo.position.set(0, 0.52, 1.17);
  g.add(vo);
  const ca = new V.Mesh(new V.CylinderGeometry(0.27, 0.27, 0.1, 48).rotateZ(PI / 2), ne);
  ca.castShadow = true;
  vo.add(ca);
  const ar = new V.Mesh(new V.TorusGeometry(0.268, 0.016, 10, 56).rotateY(PI / 2), ro);
  ar.castShadow = true;
  vo.add(ar);
  const as = new V.Group();
  vo.add(as);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * 2 * PI;
    for (const s of [1, -1]) {
      const b = new V.Mesh(new V.BoxGeometry(6e-3, 0.17, 0.034), al);
      b.position.set(s * 0.054, Math.cos(a) * 0.14, Math.sin(a) * 0.14);
      b.rotation.x = a;
      as.add(b);
    }
  }
  tu(g, v(0, 0.5, 1), v(0, 1.02, 0.86), 0.016, ne);
  const pa = cj(g, 0.17, 0.13, 0.035, ne, 0, 1.06, 0.85);
  pa.rotation.x = 0.2;
  const pt = cj(g, 0.14, 0.095, 4e-3, mt("#b9d8a6", 0.4, 0, { emissive: "#7fae55", emissiveIntensity: 0.25 }), 0, 1.06, 0.831);
  pt.rotation.x = 0.2;
  for (const s of [1, -1]) {
    const o = v(0, -P.R0.foot_l.p.y - 0.014, 0.055).applyQuaternion(rx(-0.72)), p = cj(g, 0.115, 0.02, 0.31, ne, s * (P.M ? 0.1 : 0.09), 0.3 + o.y, F + o.z);
    p.rotation.x = -0.72;
  }
  tu(g, v(-0.16, 0.3, F + 0.12), v(0.16, 0.3, F + 0.12), 0.014, al);
  const as2 = new V.Group(), si = cj(as2, 0.3, 0.035, 0.24, ne, 0, 0, 0);
  cj(as2, 0.1, 0.05, 0.18, al, 0, -0.035, 0);
  g.add(as2);
  const ma = tu(g, v(-0.25, 0, 0), v(0.25, 0, 0), 0.0165, mt("#2a2522", 0.9)), ce = tu(g, v(), v(0, 0, 1), 4e-3, al);
  return { g, pon(o) {
    as2.position.set(0, o.yh - (P.M ? 0.118 : 0.11), o.z + 0.015);
    ma.userData.pon(v(-0.25, o.c.y, o.c.z), v(0.25, o.c.y, o.c.z));
    ce.userData.pon(v(0, o.c.y, o.c.z), v(0, 0.6, 0.95));
    as.rotation.x = o.f * 3;
  } };
}
const K = (...a) => a;
const RD = [[0, K(0.3, -0.55, 0.52)], [0.2, K(-0.1, -0.5, 0.5)], [0.33, K(-0.62, -0.3, -0.2)], [0.43, K(-0.55, -0.42, -0.66)], [0.5, K(-0.66, -0.66, -0.2)], [0.56, K(-0.5, -0.55, 0.56)], [0.64, K(0.28, -0.12, 0.9)], [0.74, K(0.78, 0.06, 0.42)], [0.88, K(0.55, -0.4, 0.5)]], RE = [[0, K(0.35, 0.62, 0.7)], [0.2, K(0.05, 0.9, 0.4)], [0.33, K(-0.25, 0.95, -0.1)], [0.43, K(-0.3, 0.35, -0.88)], [0.5, K(-0.62, -0.4, -0.68)], [0.56, K(-0.96, -0.08, 0.25)], [0.64, K(-0.1, 0.75, 0.65)], [0.74, K(0.5, 0.35, -0.78)], [0.88, K(0.55, 0.75, 0.3)]], RN = [[0, K(0.9, 0, -0.4)], [0.2, K(0.9, -0.1, 0.1)], [0.33, K(0.35, 0, 0.95)], [0.43, K(0.8, -0.5, -0.1)], [0.5, K(0.4, -0.75, 0.1)], [0.56, K(0.25, -0.12, 0.96)], [0.64, K(0.95, -0.35, 0.3)], [0.74, K(0.3, -0.95, -0.2)], [0.88, K(0.7, -0.6, -0.3)]], LI = [[0, K(-0.42, -0.5, 0.6)], [0.2, K(-0.3, -0.35, 0.8)], [0.33, K(-0.1, -0.15, 0.93)], [0.43, K(0.25, -0.1, 0.9)], [0.5, K(0.4, -0.25, 0.75)], [0.56, K(0.35, -0.5, 0.5)], [0.64, K(0.1, -0.45, 0.5)], [0.74, K(-0.1, -0.1, 0.6)], [0.88, K(-0.3, -0.4, 0.62)]], GI = [[0, [0]], [0.2, [-0.45]], [0.33, [-1.05]], [0.43, [-1.2]], [0.5, [-0.75]], [0.56, [-0.05]], [0.64, [0.55]], [0.74, [0.8]], [0.88, [0.3]]];
export function raqueta(P) {
  const { M, R0, LU, LF, LT, LC } = P, som = hombro(P), T = 2.5, LB = (LU + LF) * 0.985, leg = LT + LC;
  const base = (t) => {
    const f = mod(t / T, 1), gi = ciclo(GI, f)[0], gp = ciclo(GI, f + 0.025)[0] * 0.5, ba = 0.07 + 0.05 * ss(0.1, 0.25, f) * (1 - ss(0.5, 0.62, f)) + 0.03 * ss(0.92, 1, f) + 0.03 * (1 - ss(0, 0.1, f)), pe = 0.16, to = 0.24 + 0.05 * Math.sin(2 * PI * f), cv = [0.06, 0.02], X = -0.06 * ss(0.15, 0.42, f) * (1 - ss(0.5, 0.66, f)) + 0.06 * ss(0.5, 0.62, f) * (1 - ss(0.75, 0.95, f)), ca = v(X, leg * 0.985 - ba + 0.06, -0.06 + 0.1 * ss(0.48, 0.62, f) * (1 - ss(0.75, 0.95, f))), q = { ca, pe, to, gi: gi * 0.62, gp, cb: 0.08, gc: 0.1 * ss(0.2, 0.5, f) - 0.28 * gi * 0.62 * 0, cv, ci: 0.95, pul: 0.85 }, Y = ry(gi * 0.62), yp = ry(gp);
    const H = {};
    {
      const R = (n2, p2) => v().subVectors(R0[n2].p, R0[p2].p), E = (a, y) => new V.Quaternion().setFromEuler(new V.Euler(a, y, 0, "YXZ")), g = gi * 0.62, d = [["spine_01", "pelvis", E(pe, gp)], ["spine_02", "spine_01", E(pe * 0.66 + to * 0.34, g * 0.3)], ["spine_03", "spine_02", E(pe * 0.3 + to * 0.7, g * 0.6)]];
      let p = ca.clone();
      for (const [n2, a, Q] of d) p.add(R(n2, a).applyQuaternion(Q));
      const d3 = E(to, g);
      for (const [L, s] of [["_l", 1], ["_r", -1]]) H[L] = p.clone().add(R("clavicle" + L, "spine_03").applyQuaternion(d3)).add(R("upperarm" + L, "clavicle" + L).applyQuaternion(d3.clone().multiply(new V.Quaternion().setFromEuler(new V.Euler(0, -s * cv[0], s * cv[1], "YXZ")))));
    }
    const lar = (a) => {
      const l = v(...a);
      if (l.length() > 0.97) l.setLength(0.97);
      return l.multiplyScalar(LB);
    }, eje = v(...ciclo(RE, f)).normalize(), n = v(...ciclo(RN, f));
    n.addScaledVector(eje, -n.dot(eje)).normalize();
    const dir = v().crossVectors(n, eje).normalize(), W = H._r.clone().add(lar(ciclo(RD, f)));
    q.m_r = { p: W, q: mano(P, -1, dir, n) };
    q.co_r = v(-0.6, -0.7, -0.3 + 0.3 * ss(0.5, 0.7, f));
    const c = W.clone().addScaledVector(dir, 0.088 * (M ? 1 : 0.86)).addScaledVector(n, 0.031 * (M ? 1 : 0.88));
    const Wl = H._l.clone().add(lar(ciclo(LI, f))), dl = v(-0.45, 0.25, 0.85).normalize();
    q.m_l = { p: Wl, q: mano(P, 1, dl, v(-0.75, -0.5, 0.1)) };
    q.co_l = v(0.7, -0.7, -0.1);
    q.ci_l = 0.3;
    const pi = ss(0.5, 0.66, f) * (1 - ss(0.8, 0.98, f));
    q.f_l = { x: 0.3, y: 0, z: -0.02, g: 0.3, t: 0.05 * ss(0.2, 0.4, f) * (1 - ss(0.5, 0.6, f)) };
    q.f_r = { x: 0.3, y: 0.015 * pi, z: -0.16, g: 0.5 - 0.75 * pi, t: 0.1 + 0.75 * pi };
    q.ro_l = v(0.35, 0, 1);
    q.ro_r = v(-0.5 + 0.7 * pi, 0, 1);
    return { q, c, eje, n, f };
  };
  const g0 = base(0.56 * T), con = g0.c.clone().addScaledVector(g0.eje, 0.5).addScaledVector(g0.n, 0.04);
  return { T, pose(t) {
    const r = base(t), f = r.f, k = (f - 0.56) * T;
    let bo = null;
    if (f > 0.2 && f < 0.98) {
      if (k < 0) {
        const u = -k, z = con.z + 4.2 * u, x = con.x + 0.35 * u, tb = 0.34;
        let y = u < tb ? con.y - -1 * 0 + u * -1 * ((con.y - 0.035) / tb - 4.9 * tb * 1) * 1 - 4.9 * u * u * 1 : 0;
        if (u < tb) y = con.y + u * (4.9 * tb - (con.y - 0.035) / tb) - 4.9 * u * u;
        else {
          const w = u - tb;
          y = 0.035 + w * 4.6 - 4.9 * w * w;
        }
        bo = v(x, y, z);
      } else bo = v(con.x + 0.5 * k, con.y + 2.6 * k - 4.9 * k * k * 0.6, con.z + 7.5 * k);
      if (bo.z > 2.1 || bo.y < 0) bo = null;
    }
    return { q: r.q, giro: 0, flex: 0, base: "cancha", s: 0, raqueta: { c: r.c, eje: r.eje, n: r.n, bo }, giroY: 0.55 };
  } };
}
export function raquetaO(P, col) {
  const g = new V.Group(), o = new V.Group(), ro = mt(col, 0.35), ne = mt("#1b1c21", 0.85), bl = mt("#f6f3ea", 0.5), c = (r, a, b, m) => tu(o, v(0, a, 0), v(0, b, 0), r, m);
  c(0.0165, -0.07, 0.13, ne);
  c(0.019, -0.085, -0.07, ne);
  c(0.0115, 0.13, 0.19, ro);
  for (const s of [1, -1]) tu(o, v(0, 0.18, 0), v(s * 0.062, 0.31, 0), 95e-4, ro);
  const A = 0.128, B = 0.168, cy = 0.46, n = 72, pu = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * 2 * PI;
    pu.push(v(Math.sin(a) * A, cy + Math.cos(a) * B, 0));
  }
  const ar = new V.Mesh(new V.TubeGeometry(new V.CatmullRomCurve3(pu, true), 96, 0.0105, 10, true), ro);
  ar.castShadow = true;
  o.add(ar);
  const pt = [];
  for (let i = -7; i <= 7; i++) {
    const x = i / 8 * A, h = B * Math.sqrt(1 - (x / A) ** 2);
    pt.push(x, cy - h, 0, x, cy + h, 0);
  }
  for (let i = -9; i <= 9; i++) {
    const y = i / 10 * B, h = A * Math.sqrt(1 - (y / B) ** 2);
    pt.push(-h, cy + y, 0, h, cy + y, 0);
  }
  const lg = new V.BufferGeometry();
  lg.setAttribute("position", new V.Float32BufferAttribute(pt, 3));
  o.add(new V.LineSegments(lg, new V.LineBasicMaterial({ color: "#fff8e6" })));
  g.add(o);
  const bo = new V.Mesh(new V.SphereGeometry(0.034, 20, 16), mt("#d8ef3a", 0.8));
  bo.castShadow = true;
  g.add(bo);
  return { g, pon(r) {
    o.position.copy(r.c);
    o.quaternion.setFromRotationMatrix(new V.Matrix4().makeBasis(v().crossVectors(r.eje, r.n), r.eje, r.n));
    bo.visible = !!r.bo;
    if (r.bo) bo.position.copy(r.bo);
  } };
}
export function futbol(P) {
  const { M, R0, LT, LC, LU, LF } = P, som = hombro(P), T = 1.72, leg = LT + LC, LB = (LU + LF) * 0.97, R = 0.11, h = T / 2, y0 = M ? 0.36 : 0.35, zc = 0.4;
  return { T: T * 2, pose(t) {
    const f = mod(t / T, 1), sh = Math.sin(2 * PI * (f + 0.25)), gol = (o) => {
      const d = mod(f - o + 0.5, 1) - 0.5;
      return Math.exp(-((d / 0.085) ** 2) / 2);
    }, kl = gol(0), kr = gol(0.5), x = -0.075 * (kl - kr) * 1 - 0, ba = 0.03 + 0.02 * Math.cos(4 * PI * f), ca = v(x, leg * 0.978 + 0.045 - ba, -0.03), pe = 0.02, to = 0.1 + 0.05 * (kl + kr), cv = [0.03, 0.05], So = som(pe, to, cv), pb = ((u2) => {
      const a = u2 * h;
      return y0 + 0.155 + 4.905 * h * a - 4.905 * a * a;
    })(mod(f * 2, 1)), lado = f < 0.5 ? 1 : -1, u = mod(f * 2, 1), bx = 0.115 * lado * (1 - 2 * u), q = { ca, pe, to, la: 0.05 * (kl - kr), gp: 0.12 * (kr - kl), gi: 0.16 * (kl - kr), cb: 0.34 - 0.22 * Math.sin(PI * mod(f * 2, 1)), gc: 0.05 * bx / 0.115, cv, ci: 0.3 };
    for (const [L, s, k] of [["_l", 1, kl], ["_r", -1, kr]]) {
      const e = Math.pow(k, 1.2);
      q["f" + L] = { x: 0.1 + 0.015 * e, y: y0 * e * 0.93, z: -0.03 + (zc + 0.05) * e, g: 0.12 - 0.05 * e, t: -0.12 * e + 0.28 * e * (1 - e) * 2 };
      q["ro" + L] = v(s * 0.15, 0.1, 1);
      const b = 0.75 + 0.25 * (s > 0 ? kr : kl), al = 0.55 + 0.35 * b, A = v(s * So.x, So.y, So.z).add(ca), d = v(s * Math.sin(al), -Math.cos(al), 0.12 + 0.22 * (s > 0 ? kr : kl)).normalize();
      q["m" + L] = { p: A.addScaledVector(d, LB * 0.965), q: mano(P, s, v(s * 0.75, -0.5, 0.35).normalize(), v(s * -0.1, -0.9, -0.1)) };
      q["co" + L] = v(s * 0.25, -0.35, -1);
    }
    return { q, giro: 0, flex: 0, base: "cesped", s: 0, balon: { p: v(bx, pb, zc + 0.1 + 0.03 * Math.sin(PI * u)), r: t * 3 }, giroY: 0.45 };
  } };
}
export function balonO() {
  const g = new V.Group(), k = document.createElement("canvas");
  k.width = 1024;
  k.height = 512;
  const x = k.getContext("2d"), im = x.createImageData(1024, 512), ph = (1 + Math.sqrt(5)) / 2, ce = [];
  for (const a of [-1, 1]) for (const b of [-ph, ph]) ce.push(v(0, a, b), v(a, b, 0), v(b, 0, a));
  ce.forEach((c) => c.normalize());
  for (let j = 0; j < 512; j++) for (let i = 0; i < 1024; i++) {
    const t2 = j / 512 * PI, p = i / 1024 * 2 * PI, d = v(Math.sin(t2) * Math.cos(p), Math.cos(t2), Math.sin(t2) * Math.sin(p)), s = ce.map((c) => c.dot(d)).sort((a, b) => b - a), n = s[0] > 0.942 || s[0] - s[1] < 0.012 && s[0] < 0.945, o2 = (j * 1024 + i) * 4;
    im.data.set(n ? [28, 29, 34, 255] : [248, 246, 240, 255], o2);
  }
  x.putImageData(im, 0, 0);
  const t = new V.CanvasTexture(k);
  t.colorSpace = V.SRGBColorSpace;
  const o = new V.Mesh(new V.SphereGeometry(0.11, 40, 28), mt("#fff", 0.45, 0, { map: t }));
  o.castShadow = true;
  g.add(o);
  return { g, pon(b) {
    o.position.copy(b.p);
    o.rotation.set(-b.r, 0, 0.3);
  } };
}
export const PENDN = -0.26;
export function esqui(P) {
  const { M, R0, LT, LC, LU, LF } = P, som = hombro(P), T = 3.2, leg = LT + LC, p = -PENDN, LB = LU + LF;
  return { T, pose(t) {
    const w = 2 * PI * t / T, c = Math.sin(w), d = Math.cos(w), co = c * c, x = 0.2 * Math.sin(w - PI / 2) * -1, inc = 0.3 * c, r = rx(p), hh = leg * (0.79 - 0.07 * co), pe = 0.52, to = 0.72 + 0.06 * co, cv = [0.12, 0.03], px = x, base = v(px, 0, 0), gu = -0.34 * d * -1, q = { pe, to, cb: 0.12, la: -inc * 0.35, gi: gu * 0.45, gp: gu * 0.8, gc: -gu * 0.15, cv, ci: 1, pul: 0.85, res: 0.5 + 0.5 * Math.sin(w * 2) }, hip = v(px + Math.sin(inc) * -0.3, hh + 0.05, -0.1), ca = hip.clone();
    q.ca = ca;
    const sk = [];
    for (const [L, s] of [["_l", 1], ["_r", -1]]) {
      const in_ = s * c < 0 ? 0 : 1, z = 0.05 * s * c, Q = r.clone().multiply(ry(gu)).multiply(rz(inc)), o = v(s * 0.105, 0, z).applyQuaternion(ry(gu)).add(base), y = -o.z * Math.tan(p), s0 = v(o.x, y + 0.012 + s * 0.105 * -Math.sin(inc) * -0, o.z), an = v(0, R0.foot_l.p.y + 0.035, 0).applyQuaternion(Q).add(s0);
      q["f" + L] = { an, q: Q, qb: Q };
      q["ro" + L] = v(s * 0.05 + 0.25 * -Math.sin(inc), 0.15, 1);
      sk.push({ p: s0, q: Q });
      const So = som(pe, to, cv), A = v(s * So.x, So.y, So.z).applyQuaternion(ry(gu * 0.45)).add(ca), g = v(s * (M ? 0.17 : 0.15) + 0.04 * Math.sin(w + s), -(M ? 0.2 : 0.17), (M ? 0.38 : 0.32) + 0.05 * Math.sin(w * 1 + (s > 0 ? 0 : PI)));
      q["m" + L] = agarra(P, s, A.clone().add(g), v(-s * 0.25, -0.1, 1), v(-s, -0.15, -0.1));
      q["co" + L] = v(s * 0.8, -0.6, -0.3);
    }
    const ba = {};
    for (const [L, s] of [["_l", 1], ["_r", -1]]) {
      const m = q["m" + L], dd = v(-s * 0.25, -0.1, 1).normalize(), pn = v(-s, -0.15, -0.1).addScaledVector(dd, -v(-s, -0.15, -0.1).dot(dd)).normalize(), c0 = m.p.clone().addScaledVector(dd, 0.088 * (M ? 1 : 0.86)).addScaledVector(pn, 0.031 * (M ? 1 : 0.88)), e = v(-s * 0.18, 0.62, 0.78).normalize();
      ba[L] = { e, ti: c0.clone().addScaledVector(e, -1.12), c: c0 };
    }
    return { q, giro: 0, flex: 0, base: "nieve", s: t * 4.2, esquis: sk, bastones: ba, casco: 1, giroY: 0.75 };
  } };
}
export function esquisO(P, col) {
  const g = new V.Group(), n = 40, Ls = 1.56, par = [1, -1].map(() => {
    const o = new V.Group(), P2 = [], I = [], C = [], ca = new V.Color(col), cb = new V.Color("#f6f3ea");
    for (let i = 0; i <= n; i++) {
      const u = i / n, z = (u - 0.46) * Ls, w = (0.034 + 0.014 * (2 * u - 1) ** 2) * Math.pow(Math.min(1, (1 - u) * 9, u * 14), 0.5), y = 0.11 * Math.pow(Math.max(0, (u - 0.86) / 0.14), 2) + 0.02 * Math.pow(Math.max(0, (0.05 - u) / 0.05), 2);
      for (const [a, b] of [[-1, 0], [-1, 0.012], [1, 0.012], [1, 0]]) {
        P2.push(a * w, y + b, z);
        const c = Math.abs(u - 0.75) < 0.07 || Math.abs(u - 0.2) < 0.05 ? cb : ca;
        C.push(c.r, c.g, c.b);
      }
      if (i < n) for (let k = 0; k < 4; k++) {
        const a = i * 4 + k, d = i * 4 + (k + 1) % 4;
        I.push(a, d, a + 4, d, d + 4, a + 4);
      }
    }
    const ge = new V.BufferGeometry();
    ge.setAttribute("position", new V.Float32BufferAttribute(P2, 3));
    ge.setAttribute("color", new V.Float32BufferAttribute(C, 3));
    ge.setIndex(I);
    ge.computeVertexNormals();
    const m = new V.Mesh(ge, mt("#fff", 0.3, 0, { vertexColors: true, side: V.DoubleSide }));
    m.castShadow = true;
    o.add(m);
    cj(o, 0.07, 0.025, 0.3, mt("#1b1c21", 0.6), 0, 0.022, 0.06);
    g.add(o);
    return o;
  });
  return { g, pon(s) {
    s.forEach((a, i) => {
      par[i].position.copy(a.p);
      par[i].quaternion.copy(a.q);
    });
  } };
}
export function yoga(P) {
  const { M, R0, LT, LC, LU, LF } = P, som = hombro(P), T = 9, LB = (LU + LF) * 0.985, leg = LT + LC, ab = M ? 0.66 : 0.68;
  return { T, pose(t) {
    const f = mod(t / T, 1), k = ss(0.36, 0.52, f) * (1 - ss(0.8, 0.97, f)), br = Math.sin(2 * PI * f * 3), x = 0.17 + 0.02 * (1 - k), y = leg * (M ? 0.645 : 0.635) + 0.012 * br + 0.02 * k, la = 0.5 * k, ca = v(x, y, 0), cv = [-0.02, 0.03 + 0.25 * 0], E = (a, z) => new V.Quaternion().setFromEuler(new V.Euler(a, 0, z, "YXZ")), R = (n, p2) => v().subVectors(R0[n].p, R0[p2].p), q = { ca, pe: 0, to: 0.02, la: 0, cb: -0.02 - 0.25 * k, gc: 1.2 - 0.35 * k, lc: la * 0.5, cv, ci: 0.06, pul: -0.1, res: 0.5 + 0.5 * br }, G = { pelvis: E(0, la * 0.12), spine_01: E(0, la * 0.4), spine_02: E(0, la * 0.75), spine_03: E(-0.03 * k, la) };
    q.G = G;
    let p = ca.clone();
    p.add(R("spine_01", "pelvis").applyQuaternion(G.pelvis)).add(R("spine_02", "spine_01").applyQuaternion(G.spine_01)).add(R("spine_03", "spine_02").applyQuaternion(G.spine_02));
    for (const [L, s] of [["_l", 1], ["_r", -1]]) {
      const el = s > 0 ? 0.5 * k : -0.1 * k, Cq = G.spine_03.clone().multiply(new V.Quaternion().setFromEuler(new V.Euler(0, -s * cv[0], s * (cv[1] + el), "YXZ")));
      G["clavicle" + L] = Cq;
      const A = p.clone().add(R("clavicle" + L, "spine_03").applyQuaternion(G.spine_03)).add(R("upperarm" + L, "clavicle" + L).applyQuaternion(Cq));
      const a = s > 0 ? k * 2.05 + 0.02 * br : -k * 0.82 + 0.02 * br, d = v(s * Math.cos(a), Math.sin(a), s > 0 ? 0.1 * Math.sin(PI * k) : 0.12 * k).normalize(), pn = v(s * Math.sin(a) * (s > 0 ? 1 : 1), -Math.cos(a), 0), pal = s > 0 ? v(Math.sin(a), -Math.cos(a), 0) : v(-Math.sin(a) * -1, -Math.cos(a), 0);
      q["m" + L] = { p: A.addScaledVector(d, LB), q: mano(P, s, d, pal) };
      q["co" + L] = v(0, 0, -1).addScaledVector(pal, -0.35);
    }
    q.f_l = { x: ab + 0.05, y: 0.012, z: -0.045, g: PI / 2 - 0.02, t: 0 };
    q.ro_l = v(1, 0.1, 0.06);
    q.f_r = { x: ab + 0.02, y: 0.012, z: 0, g: -0.12, t: 0 };
    q.f_r.g = 0.15;
    q.ro_r = v(-0.35, 0, 1);
    return { q, giro: 0, flex: 0, base: "estera", s: 0, agua: 1, giroY: 0.1 };
  } };
}
export function boxeo(P) {
  const A = clip(P, "jab"), B = clip(P, "cross"), f = P.R0.thigh_l.p.y / CLIPS.LP, S = pisada(P, A, f), Ta = A.T - 1 / 30, Tb = B.T - 1 / 30, T = Ta * 2 + Tb + 0.35;
  return { T, pose(t) {
    const u = mod(t, T), m = (C2, x) => C2.lee(Math.min(x, C2.T - 0.034));
    let r;
    const me = 0.1, se = [[A, 0, Ta], [A, Ta, Ta], [B, 2 * Ta, Tb + 0.35]], i = u < Ta ? 0 : u < 2 * Ta ? 1 : 2, [C, a] = se[i];
    r = m(C, u - a);
    const w = ss(0, me, u - a);
    if (w < 1) {
      const [D, b, dl] = se[(i + 2) % 3], o = m(D, dl);
      for (const n in r.g) r.g[n] = o.g[n].clone().slerp(r.g[n], w);
      r.ca = o.ca.clone().lerp(r.ca, w);
    }
    const pos = fk(P, r.ca, r.g), mi = Math.min(...["_l", "_r"].flatMap((L) => [[pos["foot" + L], r.g["foot" + L], v(0, -P.R0.foot_l.p.y, -0.05)], [pos["ball" + L], r.g["ball" + L], v(0, -P.R0.ball_l.p.y, 0.05)]]).map(([p, q, o]) => o.clone().applyQuaternion(q).add(p).y));
    r.ca.y -= mi;
    return { q: postura(P, r.g, r.ca, { ci: 0.95, pul: 0.7 }), giro: 0, flex: 0, base: "ring", s: 0, guantes: 1, giroY: 0.7 };
  } };
}
export function guantes(P, col) {
  const g = new V.Group(), e = P.M ? 1 : 0.9, m = new V.MeshPhysicalMaterial({ color: col, roughness: 0.38, clearcoat: 0.5 }), bl = mt("#f6f3ea", 0.7), o = {};
  for (const [L, s] of [["_l", 1], ["_r", -1]]) {
    const k = new V.Group(), a = new V.Mesh(new V.SphereGeometry(1, 36, 28), m);
    a.scale.set(0.092 * e, 0.07 * e, 0.076 * e);
    a.position.set(s * 0.088 * e, -0.02 * e, 0);
    const c = new V.Mesh(new V.CapsuleGeometry(0.029 * e, 0.05 * e, 8, 18).rotateZ(PI / 2), m);
    c.position.set(s * 0.075 * e, -0.035 * e, 0.064 * e);
    c.rotation.y = s * 0.35;
    const b = new V.Mesh(new V.CylinderGeometry(0.05 * e, 0.053 * e, 0.085 * e, 28).rotateZ(PI / 2), m);
    b.position.x = -s * 0.02 * e;
    const d = new V.Mesh(new V.CylinderGeometry(0.0545 * e, 0.0545 * e, 0.03 * e, 28).rotateZ(PI / 2), bl);
    d.position.x = -s * 0.04 * e;
    for (const x of [a, b, c, d]) {
      x.castShadow = true;
      k.add(x);
    }
    g.add(k);
    o[L] = k;
  }
  return { g, o };
}
export function baile(P) {
  const C = clip(P, "baile"), f = P.R0.thigh_l.p.y / CLIPS.LP;
  return { T: C.T * 2, pose(t) {
    const { g, ca } = C.lee(t, f), pos = fk(P, ca, g), mi = Math.min(...["_l", "_r"].flatMap((L) => [[pos["foot" + L], g["foot" + L], v(0, -P.R0.foot_l.p.y, -0.05)], [pos["ball" + L], g["ball" + L], v(0, -P.R0.ball_l.p.y, 0.05)]]).map(([p, q, o]) => o.clone().applyQuaternion(q).add(p).y));
    ca.y -= mi;
    return { q: postura(P, g, ca, { ci: 0.4 }), giro: 0, flex: 0, base: "disco", s: 0, giroY: 0.1 };
  } };
}
/** El mismo baile, sin pista: para subirse a cualquier sitio. */
export function celebra(P) {
  const B = baile(P);
  return { T: B.T, pose: (t) => ({ ...B.pose(t), base: "pila" }) };
}
export function neutra(P) {
  const C = clip(P, "quieto"), f = P.R0.thigh_l.p.y / CLIPS.LP, T = C.T * 4, { M } = P;
  return { T, pose(t) {
    const u = mod(t, T), { g, ca } = C.lee(u, f), k = ss(2.4, 3.3, u) * (1 - ss(6.6, 7.5, u));
    let pos = fk(P, ca, g);
    const mi = Math.min(...["_l", "_r"].map((L) => v(0, -P.R0.foot_l.p.y, 0).applyQuaternion(g["foot" + L]).add(pos["foot" + L]).y));
    ca.y -= mi;
    g.Head.premultiply(ry(0.22 * k)).multiply(rx(0.42 * k));
    g.neck_01.premultiply(ry(0.1 * k)).multiply(rx(0.16 * k));
    const q = postura(P, g, ca, { ci: 0.3 }), A = q.pos.upperarm_l, W = A.clone().add(v(-0.13 * (M ? 1 : 0.85), -(M ? 0.235 : 0.2), M ? 0.33 : 0.27)), d = v(-0.97, 0.12, 0.2).normalize();
    q.m_l.p = q.m_l.p.clone().lerp(W, k).add(v(0, 0, 0.12 * Math.sin(PI * k)));
    q.m_l.q = q.m_l.q.clone().slerp(mano(P, 1, d, v(0.1, -0.72, 0.68)), k);
    q.co_l = q.co_l.clone().lerp(v(0.75, -0.65, 0.1), k);
    return { q, giro: 0, flex: 0, base: "suelo", s: 0, reloj: 1, giroY: 0.15 };
  } };
}
export function relojO(P) {
  const g = new V.Group(), e = P.M ? 1 : 0.86, ne = mt("#17181d", 0.5), c = new V.Mesh(new V.CylinderGeometry(0.0215, 0.0225, 0.011, 36), mt("#3a3d45", 0.3, 0.8)), p = new V.Mesh(new V.CylinderGeometry(0.0185, 0.0185, 0.0115, 36), mt("#8fe3c0", 0.25, 0, { emissive: "#3fd09a", emissiveIntensity: 0.55 })), x = -0.045 * e, y = 0.0395 * e;
  c.position.set(x, y, 0);
  p.position.set(x, y + 1e-3, 0);
  const b = new V.Mesh(new V.TorusGeometry(0.0385 * e, 42e-4, 8, 40).rotateY(PI / 2), ne);
  b.position.x = x;
  b.scale.set(3.2, 1, 1.02);
  for (const o of [c, p, b]) {
    o.castShadow = true;
    g.add(o);
  }
  return { g };
}

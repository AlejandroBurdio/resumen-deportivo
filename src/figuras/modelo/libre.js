/* Dominadas estrictas y flexiones, con su pórtico. */
import * as V from "three";
import { pch } from "./sentadilla.js";
const v = (x = 0, y = 0, z = 0) => new V.Vector3(x, y, z), PI = Math.PI, cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ss = (a, b, x) => {
  x = cl((x - a) / (b - a));
  return x * x * (3 - 2 * x);
}, gs = (x, m, s) => Math.exp(-((x - m) ** 2) / (2 * s * s)), rx = (a, y = 0, z = 0) => new V.Quaternion().setFromEuler(new V.Euler(a, y, z, "YXZ")), suave = (q) => q * q * 1.14 / (Math.max(0, q) + 0.14);
export const hombro = (P) => {
  const R0 = P.R0, r = (a, b) => v().subVectors(R0[a].p, R0[b].p), o = [r("spine_01", "pelvis"), r("spine_02", "spine_01"), r("spine_03", "spine_02"), r("clavicle_l", "spine_03"), r("upperarm_l", "clavicle_l")];
  return (pe, to, cv) => {
    const p = v();
    [rx(pe), rx(pe * 0.66 + to * 0.34), rx(pe * 0.3 + to * 0.7), rx(to), rx(to).multiply(rx(0, -cv[0], cv[1]))].forEach((q, i) => p.add(o[i].clone().applyQuaternion(q)));
    return p;
  };
};
const mano = (P, s, dir, pal) => P.marco(dir, pal).multiply(P.marco(v(s, 0, 0), v(0, -1, 0)).invert());
export const ALTO = 2.36, TD = 16.2, TF = 13.2;
export function dominadas(P) {
  const { M, LU, LF, LT, LC, R0 } = P, som = hombro(P), hT = v().subVectors(R0.thigh_l.p, R0.pelvis.p), kH = 0.088 * (M ? 1 : 0.86), kP = 0.031 * (M ? 1 : 0.88), LB = (LU + LF) * 0.9965, LM = Math.hypot(LB + kH, kP), ag = M ? 0.34 : 0.285, leg = (LT + LC) * 0.988;
  const reps = [[1.2, 0.95, 0.18, 1.25, 0], [4.5, 1.05, 0.15, 1.3, 0.45], [8, 2.2, 0.3, 1.6, 1]], ks = [[0, 0]], kc = [[0, 0]];
  for (const [a, u, h, b, du] of reps) {
    const t = a + 0.25;
    kc.push([a, 0], [a + 0.5, 1]);
    ks.push([t, 0], [t + u * 0.3, 0.3 - 0.03 * du], [t + u * (0.55 - 0.03 * du), 0.62 - 0.02 * du], [t + u * 0.78, 0.83 - 0.02 * du], [t + u, 1], [t + u + h, 1 - 0.02 * du]);
    const q = t + u + h;
    ks.push([q + b * 0.35, 0.68], [q + b * 0.72, 0.17], [q + b, 0]);
    kc.push([q + b * 0.7, 1], [q + b + 0.25, 0]);
  }
  ks.push([TD, 0]);
  kc.push([TD, 0]);
  const su = pch(ks), es = pch(kc);
  const yTop = ALTO - (M ? 0.125 : 0.1);
  return { T: TD, pose(t) {
    t = (t % TD + TD) % TD;
    const u = suave(su(t)), c = es(t), vu = (su(t + 0.16) - su(t - 0.16)) / 0.32, ub = suave(su(Math.max(0, t - 0.16)));
    let e = 0;
    for (const [a, uu, h, b, du] of reps) e = Math.max(e, ss(a + 0.2, a + 0.5, t) * (1 - ss(a + 0.25 + uu + h, a + 0.5 + uu + h, t)) * (0.5 + 0.5 * du));
    let rs = 0.4 + 0.3 * Math.sin(t * 2 * PI * 5 / TD);
    for (const [a, uu, h, b] of reps) {
      const k = ss(a - 0.6, a, t) * (1 - ss(a + uu + 0.3, a + uu + h + b, t));
      rs = rs * (1 - k) + k;
    }
    {
      const k = ss(13, 13.6, t) * (1 - ss(15.3, TD, t));
      rs = rs * (1 - k) + k * (0.5 + 0.5 * Math.sin((t - 13) * 5.2));
    }
    const s1 = Math.sin(t * 2 * PI * 5 / TD), s2 = Math.sin(t * 2 * PI * 7 / TD + 1), tem = e * Math.sin(t * 27) * 12e-4;
    const cv = [-0.02 - 0.22 * u, 0.44 - 0.4 * c - 0.12 * u + 0.03 * (1 - c) * (rs - 0.5)], to = -0.03 - 0.2 * Math.sin(u * PI * 0.62) - 0.05 * e * gs(u, 0.85, 0.2) + 0.012 * s1, pe = to + 0.1 + 0.05 * u, S = som(pe, to, cv);
    const sz = -0.035 - 0.085 * ss(0, 0.8, u) + 6e-3 * s1, dx = S.x - ag, y0 = ALTO - Math.sqrt(LM * LM - dx * dx - sz * sz), sy = y0 + (yTop - y0) * u + tem, hip = v(s2 * 4e-3 + e * 8e-3 * Math.sin(t * 3), sy - S.y, sz - S.z);
    const q = { ca: hip, pe, to, res: rs, la: s2 * 8e-3 + e * 0.02 * Math.sin(t * 2.4), gp: s1 * 0.012, gi: s1 * 0.01, cb: -0.04 - 0.3 * ss(0.25, 0.9, u) + 0.12 * (1 - c) + 0.1 * gs(u, 0.3, 0.2) * c, gc: s1 * 0.03 * (1 - e), lc: s2 * 0.02, cv, ci: 1 };
    const A0 = v(hT.x, hT.y, hT.z).applyQuaternion(rx(pe)).add(hip);
    for (const [L, s] of [["_l", 1], ["_r", -1]]) {
      const gp = v(s * ag, ALTO, 0), So = S.clone().add(hip);
      So.x = s * S.x + hip.x;
      const pal = v(0, 0, 1), pn = pal.clone(), dir = v();
      for (let i = 0; i < 5; i++) {
        dir.copy(gp).addScaledVector(pn, -kP).sub(So).normalize();
        dir.lerp(v(s * 0.1, 1, -0.06).normalize(), ss(0.03, 0.45, u)).normalize();
        pn.copy(pal).addScaledVector(dir, -pal.dot(dir)).normalize();
      }
      q["m" + L] = { p: gp.addScaledVector(dir, -kH).addScaledVector(pn, -kP), q: mano(P, s, dir, pal) };
      q["co" + L] = v(s * (0.75 - 0.25 * u), -0.35 - 0.65 * u, 0.55 - 0.35 * u);
      const lu = e * gs(u, 0.8, 0.22) * Math.sin(t * 6.5 + (s > 0 ? 0 : 2.1)), al = 0.1 + 0.16 * ub - 0.05 * vu + 0.02 * s1 * (s > 0 ? 1 : 0.7) + 0.13 * lu, ex = 0.997 - 0.02 * ub - 0.045 * lu * lu, hj = A0.clone();
      hj.x = s * hT.x + hip.x;
      const an = hj.clone().add(v(s * (0.012 + 0.012 * ub), -Math.cos(al), Math.sin(al)).normalize().multiplyScalar(leg * ex));
      q["f" + L] = { an, g: 0.16, t: 0.85 - al * 0.4 + 0.05 * s2 };
      q["ro" + L] = v(s * 0.2, Math.sin(al), 1);
    }
    return { q, portico: 1, d: 1 - u, e, giro: 0, flex: 0, cara: som(pe, to, cv).y + hip.y };
  } };
}
export function flexiones(P) {
  const { M, LU, LF, LT, LC, R0 } = P, som = hombro(P), hT = v().subVectors(R0.thigh_l.p, R0.pelvis.p), LB = (LU + LF) * 0.9965, leg = (LT + LC) * 0.994, wy = M ? 0.036 : 0.031, ag = M ? 0.285 : 0.24, pit = 1.27, tb = v().subVectors(R0.foot_l.p, R0.ball_l.p).applyQuaternion(rx(pit)), yb = M ? 0.207 : 0.205, OZ = 0.52;
  const reps = [[0.8, 0.72, 0.1, 0.6, 0], [2.35, 0.72, 0.1, 0.6, 0.1], [3.9, 0.76, 0.1, 0.66, 0.25], [5.55, 0.82, 0.12, 0.82, 0.5], [7.5, 1, 0.16, 1.55, 1]], ks = [[0, 0]];
  for (const [a, b, h, u, du] of reps) {
    ks.push([a, 0], [a + b * 0.3, 0.18], [a + b * 0.68, 0.74], [a + b, 1], [a + b + h, 1]);
    const q = a + b + h;
    ks.push([q + u * 0.25, 0.74 + 0.02 * du], [q + u * (0.5 + 0.04 * du), 0.43], [q + u * (0.78 + 0.03 * du), 0.13], [q + u, 0]);
  }
  ks.push([TF, 0]);
  const ba = pch(ks);
  const cuer = (ph, dl, cv) => {
    const th = PI / 2 - ph, pe = th - 0.03 + dl * 0.6, to = th - dl, A = v(0, tb.y + R0.ball_l.p.y, 0), hj = A.clone().add(v(0, Math.sin(ph), Math.cos(ph)).multiplyScalar(leg)), hip = hj.sub(v(0, hT.y, hT.z).applyQuaternion(rx(pe)));
    return { hip, pe, to, A, S: som(pe, to, cv).add(hip) };
  }, busca = (y, dl, cv) => {
    let a = -0.1, b = 0.8;
    for (let i = 0; i < 26; i++) {
      const m = (a + b) / 2;
      if (cuer(m, dl, cv).S.y < y) a = m;
      else b = m;
    }
    return cuer((a + b) / 2, dl, cv);
  };
  const cA = [0.2, 0], ref = (() => {
    let c = busca(0.58, 0, cA);
    for (let i = 0; i < 6; i++) {
      const dx = c.S.x - ag;
      c = busca(wy + Math.sqrt(LB * LB - dx * dx - 9e-4), 0, cA);
    }
    return c;
  })(), z0 = -ref.S.z - 0.03;
  return { T: TF, pose(t) {
    t = (t % TF + TF) % TF;
    const d = suave(ba(t));
    let e = 0;
    for (const [a, b, h, u, du] of reps) e = Math.max(e, ss(a + b - 0.1, a + b + h + 0.05, t) * (1 - ss(a + b + h + u * 0.85, a + b + h + u + 0.15, t)) * (0.35 + 0.65 * du));
    let rs = 0.45 + 0.25 * Math.sin(t * 2 * PI * 5 / TF);
    for (const [a, b, h, u] of reps) {
      const k = ss(a - 0.1, a + b * 0.8, t) * (1 - ss(a + b + h + u * 0.6, a + b + h + u + 0.1, t));
      rs = rs * (1 - k) + k;
    }
    {
      const k = ss(10.3, 10.8, t) * (1 - ss(12.4, TF, t));
      rs = rs * (1 - k) + k * (0.5 + 0.5 * Math.sin((t - 10.3) * 5.4));
    }
    const s1 = Math.sin(t * 2 * PI * 4 / TF), s2 = Math.sin(t * 2 * PI * 6 / TF + 1), cv = [0.2 - 0.42 * d + 0.05 * (1 - d) * (rs - 0.5), -0.02], dl = 0.02 + 0.085 * e * gs(d, 0.5, 0.24) + 0.012 * (rs - 0.5) * (1 - d) - (M ? 0.11 : 0.01) * d;
    let c = busca(0.5, dl, cv);
    for (let i = 0; i < 4; i++) {
      const dx = c.S.x - ag, dz = c.S.z + z0, yt = wy + Math.sqrt(LB * LB - dx * dx - dz * dz);
      c = busca(yt + (yb - yt) * d + e * Math.sin(t * 28) * 9e-4 * gs(d, 0.5, 0.3), dl, cv);
    }
    const o = v(s2 * 2e-3 + e * 5e-3 * Math.sin(t * 3.2), 0, z0 + OZ), q = { ca: c.hip.clone().add(o), pe: c.pe, to: c.to, res: rs, la: 0, cb: c.to - 0.42 - 0.3 * d + 0.2 * e * gs(d, 0.5, 0.3) - 0.05 * (rs - 0.5), gc: s1 * 0.02, lc: e * 0.03 * Math.sin(t * 2.2), cv, ci: 0.1, pul: -0.78 };
    for (const [L, s] of [["_l", 1], ["_r", -1]]) {
      const dir = v(s * 0.1, 0, 1).normalize(), pal = v(0, -1, 0);
      q["m" + L] = { p: v(s * ag, wy, OZ), q: mano(P, s, dir, pal) };
      q["co" + L] = v(s * 0.72, 0.35, -0.9);
      q["f" + L] = { x: hT.x * (M ? 0.95 : 0.85), y: 0, z: c.A.z - tb.z + z0 + OZ - (R0.ball_l.p.z - R0.foot_l.p.z), g: 0, t: pit };
      q["ro" + L] = v(s * 0.05, -1, 0.1);
    }
    return { q, d, e, giro: 0, flex: 0, giroY: 1.2 };
  } };
}
export function portico() {
  const g = new V.Group(), ne = new V.MeshStandardMaterial({ color: "#26272d", roughness: 0.55, metalness: 0.3 }), ac = new V.MeshStandardMaterial({ color: "#b9bcc4", roughness: 0.32, metalness: 0.85 }), caja = (w, h, d, x, y, z) => {
    const o = new V.Mesh(new V.BoxGeometry(w, h, d), ne);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    g.add(o);
  };
  const b = new V.Mesh(new V.CylinderGeometry(0.0155, 0.0155, 1.64, 20), ac);
  b.rotation.z = PI / 2;
  b.position.y = ALTO;
  b.castShadow = true;
  g.add(b);
  for (const s of [1, -1]) {
    caja(0.07, ALTO + 0.1, 0.07, s * 0.85, (ALTO + 0.1) / 2, 0);
    caja(0.09, 0.03, 0.9, s * 0.85, 0.015, 0);
    for (const z of [1, -1]) {
      const o = new V.Mesh(new V.BoxGeometry(0.045, 0.62, 0.045), ne);
      o.position.set(s * 0.85, 0.26, z * 0.2);
      o.rotation.x = -z * 0.66;
      o.castShadow = true;
      g.add(o);
    }
  }
  return g;
}

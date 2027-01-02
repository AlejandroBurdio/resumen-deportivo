/* Movimientos de la Universal Animation Library (Quaternius, CC0) adaptados a las medidas de cada atleta. */
import { CLIPS } from "./biblioteca.js";
import * as V from "three";
const v = (x = 0, y = 0, z = 0) => new V.Vector3(x, y, z);
export const ESP = ["pelvis", "spine_01", "spine_02", "spine_03", "neck_01", "Head", "clavicle_l", "clavicle_r"];
export function fk(P, ca, g) {
  const { R0 } = P, pos = { pelvis: ca }, h = (n, pa) => pos[n] = v().subVectors(R0[n].p, R0[pa].p).applyQuaternion(g[pa]).add(pos[pa]);
  h("spine_01", "pelvis");
  h("spine_02", "spine_01");
  h("spine_03", "spine_02");
  h("neck_01", "spine_03");
  h("Head", "neck_01");
  for (const L of ["_l", "_r"]) {
    h("clavicle" + L, "spine_03");
    h("upperarm" + L, "clavicle" + L);
    h("lowerarm" + L, "upperarm" + L);
    h("hand" + L, "lowerarm" + L);
    h("thigh" + L, "pelvis");
    h("calf" + L, "thigh" + L);
    h("foot" + L, "calf" + L);
    h("ball" + L, "foot" + L);
  }
  return pos;
}
export function clip(P, k) {
  const C = CLIPS.c[k], B = CLIPS.B, nb = B.length, { R0 } = P, es = R0.thigh_l.p.y / CLIPS.LP, a = new V.Quaternion(), b = new V.Quaternion();
  return { T: C.T, lee(t, f = es) {
    const x = (t / C.T % 1 + 1) % 1 * C.N, i = Math.floor(x) % C.N, j = (i + 1) % C.N, u = x - Math.floor(x), g = {};
    B.forEach((n, m) => {
      const o = (i * nb + m) * 4, p = (j * nb + m) * 4;
      a.set(C.q[o], C.q[o + 1], C.q[o + 2], C.q[o + 3]).normalize();
      b.set(C.q[p], C.q[p + 1], C.q[p + 2], C.q[p + 3]).normalize();
      g[n] = a.clone().slerp(b, u);
    });
    const ca = v(...[0, 1, 2].map((d) => (C.p[i * 3 + d] * (1 - u) + C.p[j * 3 + d] * u) / 1e4 * f)).add(R0.pelvis.p);
    return { g, ca };
  } };
}
export function postura(P, g, ca, ex = {}) {
  const pos = fk(P, ca, g), q = { ca, pe: 0, to: 0, cb: 0, cv: [0, 0], ci: 0.3, G: Object.fromEntries(ESP.map((n) => [n, g[n]])), pos };
  for (const L of ["_l", "_r"]) {
    q["m" + L] = { p: pos["hand" + L], q: g["hand" + L] };
    q["co" + L] = v(0, 0, -1).applyQuaternion(g["upperarm" + L]);
    q["f" + L] = { an: pos["foot" + L], q: g["foot" + L], qb: g["ball" + L] };
    q["ro" + L] = v(0, 0, 1).applyQuaternion(g["thigh" + L]);
  }
  return Object.assign(q, ex);
}
export function clips(P) {
  const o = {};
  for (const k in CLIPS.c) {
    const c = clip(P, k);
    o["c_" + k] = { T: c.T, pose(t) {
      const { g, ca } = c.lee(t);
      return { q: postura(P, g, ca), giro: 0, flex: 0 };
    } };
  }
  return o;
}

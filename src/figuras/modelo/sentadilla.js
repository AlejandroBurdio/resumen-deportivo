/* Sentadilla trasera con barra. */
import * as V from "three";
const v = (x = 0, y = 0, z = 0) => new V.Vector3(x, y, z), PI = Math.PI, cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ss = (a, b, x) => {
  x = cl((x - a) / (b - a));
  return x * x * (3 - 2 * x);
}, gs = (x, m, s) => Math.exp(-((x - m) ** 2) / (2 * s * s));
export function pch(k) {
  const n = k.length, t = k.map((a) => a[0]), y = k.map((a) => a[1]), d = [], m = [0];
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (t[i + 1] - t[i]));
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
  m.push(0);
  return (x) => {
    if (x <= t[0]) return y[0];
    if (x >= t[n - 1]) return y[n - 1];
    let i = 0;
    while (t[i + 1] < x) i++;
    const h = t[i + 1] - t[i], s = (x - t[i]) / h, a = s * s, b = a * s;
    return y[i] * (2 * b - 3 * a + 1) + h * m[i] * (b - 2 * a + s) + y[i + 1] * (3 * a - 2 * b) + h * m[i + 1] * (b - a);
  };
}
const reps = [[1, 1.35, 1.15, 0], [4.75, 1.3, 1.5, 0.5], [9, 1.4, 2.35, 1]], ks = [[0, 0]];
for (const [t, ba, su, du] of reps) {
  ks.push([t, 0], [t + ba * 0.22, 0.1], [t + ba * 0.62, 0.62], [t + ba * 0.9, 0.965], [t + ba, 1], [t + ba + 0.07, 0.985]);
  const u = t + ba + 0.07;
  ks.push([u + su * 0.16, 0.83], [u + su * 0.34, 0.6], [u + su * (0.5 + du * 0.08), 0.47 - du * 0.03], [u + su * (0.62 + du * 0.12), 0.34], [u + su * 0.86, 0.09], [u + su, 0]);
}
export const T = 15.2;
ks.push([T, 0]);
const dep = pch(ks);
const res = (t) => {
  let r = 0.35 + 0.2 * Math.sin(t * 2 * PI * 5 / T);
  for (const [i, [a, b, c]] of reps.entries()) {
    const f = a + b + c;
    r = r * (1 - ss(a - 0.75, a - 0.1, t) * (1 - ss(f - 0.35, f + 0.1, t))) + 1 * ss(a - 0.75, a - 0.1, t) * (1 - ss(f - 0.35, f + 0.1, t));
  }
  {
    const k = ss(12.5, 13.5, t) * (1 - ss(14.2, 15.2, t));
    r = r * (1 - k) + k * (0.5 + 0.5 * Math.sin((t - 12.9) * 5.2 - 0.9));
  }
  return r;
};
const esf = (t) => {
  let e = 0;
  for (const [a, b, c, d] of reps) {
    const u = a + b;
    e = Math.max(e, ss(u - 0.5, u + 0.25, t) * (1 - ss(u + c * 0.8, u + c + 0.15, t)) * (0.55 + 0.45 * d));
  }
  return e;
};
export function sentadilla(P) {
  const { LT, LC } = P, leg = LT + LC, M = P.M, w = P.hipx + (M ? 0.115 : 0.095), g = 0.42, R0 = P.R0, y0 = P.ank + leg * 0.991 - (R0.thigh_l.p.y - R0.pelvis.p.y), zA = -0.055, mid = zA + 0.062;
  const agar = M ? 0.45 : 0.385;
  const off = v().subVectors(R0.spine_03.p, R0.pelvis.p), bL = M ? v(0, R0.neck_01.p.y - R0.spine_03.p.y - 0.03, -0.148 - R0.spine_03.p.z) : v(0, R0.neck_01.p.y - R0.spine_03.p.y - 0.018, -0.152 - R0.spine_03.p.z);
  let mem = {};
  const pose = (d, t, o) => {
    const e = o.e, hip = v(0, y0 - (y0 - (P.ank + LC * (M ? 0.845 : 0.85))) * (d * d * 1.14 / (Math.max(0, d) + 0.14)), 0);
    const hz = zA + 0.07 * (1 - ss(0, 0.5, d)) + 0.012 - 0.215 * Math.sin(Math.min(1, d * 1.05) * PI / 2) - 0.03 * gs(d, 0.55, 0.18) * (1 + e);
    hip.z = hz;
    let th = 0;
    const ex = 0.1 * e * gs(d, 0.52, 0.17);
    for (let i = 0; i < 9; i++) {
      const pe = th * 1.06 - 0.03 + 0.1 * ss(0.86, 1, d) * -1, b = off.clone();
      const c = bar(hip, pe, th);
      th += (mid - c.z + ex * 0) * 1.5;
      th = cl(th, -0.1, 1.1);
    }
    return { hip, th };
  };
  const rx = (a) => new V.Quaternion().setFromEuler(new V.Euler(a, 0, 0));
  const bar = (hip, pe, to) => {
    const r = (a, b) => v().subVectors(R0[a].p, R0[b].p), p = hip.clone();
    p.add(r("spine_01", "pelvis").applyQuaternion(rx(pe)));
    p.add(r("spine_02", "spine_01").applyQuaternion(rx(pe * 0.66 + to * 0.34)));
    p.add(r("spine_03", "spine_02").applyQuaternion(rx(pe * 0.3 + to * 0.7)));
    return p.add(bL.clone().applyQuaternion(rx(to)));
  };
  return { T, w, pose(t) {
    t = (t % T + T) % T;
    const d = dep(t), vd = (dep(t + 0.04) - dep(t - 0.04)) / 0.08, ad = (dep(t + 0.05) - 2 * d + dep(t - 0.05)) / 25e-4, e = esf(t), rs = res(t), s1 = Math.sin(t * 2 * PI * 4 / T), s2 = Math.sin(t * 2 * PI * 6 / T + 1), can = ss(12.4, 13.2, t) * (1 - ss(14.3, 15.2, t)), { hip, th } = pose(d, t, { e });
    const tmb = e * (Math.sin(t * 31) * 11e-4 + Math.sin(t * 23.7) * 14e-4);
    hip.x = s1 * 4e-3 + s2 * 2e-3 + e * 8e-3 * Math.sin(t * 3.1);
    hip.y += (rs - 0.5) * 3e-3 - can * 8e-3;
    const pe = th * 1.06 - 0.03 - 0.1 * ss(0.86, 1, d) + e * 0.05 * gs(d, 0.55, 0.16), to = th - e * 0.02;
    const B = bar(hip, pe, to);
    B.x = hip.x;
    B.y += tmb;
    const il = e * 0.018 * Math.sin(t * 2.3 + 0.6);
    const q = { ca: hip, pe, to, res: rs, la: s2 * 6e-3 + il * 0.4, gp: s1 * 8e-3, gi: s2 * 0.01, cb: -0.01 + 0.09 * d + 0.05 * e - 0.06 * gs(d, 1, 0.1) + can * 0.2 - 0.04 * (rs - 0.5), gc: s1 * 0.02 + can * 0.22 * Math.sin((t - 12.6) * 1.9), lc: s2 * 0.02, cv: [0.34, 0.1 + 0.03 * rs], ci: 1 };
    const knee = e * 0.055 * gs(d, 0.58, 0.16);
    for (const [L, s] of [["_l", 1], ["_r", -1]]) {
      const peso = s1 * 0.5 * s;
      q["f" + L] = { x: w, z: zA + (s > 0 ? 4e-3 : -6e-3), g, ro: g + 0.1 * ss(0.1, 0.8, d) - knee * (s > 0 ? 1 : 0.6) * 2.2 + Math.sin(t * 9 + s) * 6e-3 * e, t: 0 };
      const gp = B.clone();
      gp.x = s * agar + B.x;
      gp.y += s * il * agar;
      const tq = rx(to), dir = v(s * 0.2, 0.96, 0.02).applyQuaternion(rx(to * 0.62)).normalize(), pal = v(0, -0.02, 1).applyQuaternion(rx(to * 0.62));
      const hq = P.marco(dir, pal).multiply(P.marco(v(s, 0, 0), v(0, -1, 0)).invert());
      const pn = pal.clone().addScaledVector(dir, -pal.dot(dir)).normalize();
      q["m" + L] = { p: gp.clone().addScaledVector(dir, -0.088 * (M ? 1 : 0.86)).addScaledVector(pn, -0.031 * (M ? 1 : 0.88)), q: hq };
      q["co" + L] = v(s * 0.3, -1, -0.12).applyQuaternion(rx(to * 0.45));
    }
    return { q, barra: B, giro: il, d, e, flex: cl(ad * 11e-4 + (vd > 0 ? 0 : -vd) * 6e-4, -0.011, 0.011) };
  } };
}

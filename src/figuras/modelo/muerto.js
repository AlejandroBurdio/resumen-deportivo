/* Peso muerto con barra. */
import * as V from "three";
const v = (x = 0, y = 0, z = 0) => new V.Vector3(x, y, z), PI = Math.PI, cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ss = (a, b, x) => {
  x = cl((x - a) / (b - a));
  return x * x * (3 - 2 * x);
}, gs = (x, m, s) => Math.exp(-((x - m) ** 2) / (2 * s * s)), rx = (a) => new V.Quaternion().setFromEuler(new V.Euler(a, 0, 0));
import { pch } from "./sentadilla.js";
export const R = 0.225;
const reps = [[1.1, 1.15, 0.55, 1.1, 0], [4.75, 1.25, 0.55, 1.1, 0.5], [8.5, 2, 0.8, 1.2, 1]], TE = 0.45;
export const T = 15.4;
const ks = [[0, 0]], kl = [[0, 0]];
for (const [a, u, h, b, du] of reps) {
  const t = a + TE;
  kl.push([a, 0], [t, 1]);
  ks.push([t, 0], [t + u * 0.2, 0.11], [t + u * (0.42 + 0.02 * du), 0.36], [t + u * (0.6 + 0.1 * du), 0.52 + 0.02 * (1 - du)], [t + u * 0.88, 0.93], [t + u, 1], [t + u + h, 1]);
  const q = t + u + h;
  ks.push([q + b * 0.3, 0.72], [q + b * 0.62, 0.3], [q + b * 0.9, 0.035], [q + b, 0]);
  kl.push([q + b - 0.04, 1], [q + b + 0.22, 0]);
}
ks.push([T, 0]);
kl.push([T, 0]);
const pr = pch(ks), car = pch(kl);
export function muerto(P) {
  const { M, R0, LU, LF, LT, LC } = P, leg = LT + LC, w = P.hipx + (M ? 0.035 : 0.03), g = 0.2, zA = -0.055, agar = M ? 0.262 : 0.25, cv = [-0.06, -0.05], kH = 0.088 * (M ? 1 : 0.86), kP = 0.031 * (M ? 1 : 0.88), LB = (LU + LF) * 0.9965, LM = Math.hypot(LB + kH, kP), r = (a, b) => v().subVectors(R0[a].p, R0[b].p), o1 = r("spine_01", "pelvis"), o2 = r("spine_02", "spine_01"), o3 = r("spine_03", "spine_02"), oc = r("clavicle_l", "spine_03"), ou = r("upperarm_l", "clavicle_l"), hT = r("thigh_l", "pelvis");
  const som = (pe, to) => {
    const p = v();
    p.add(o1.clone().applyQuaternion(rx(pe)));
    p.add(o2.clone().applyQuaternion(rx(pe * 0.66 + to * 0.34)));
    p.add(o3.clone().applyQuaternion(rx(pe * 0.3 + to * 0.7)));
    p.add(oc.clone().applyQuaternion(rx(to)));
    return p.add(ou.clone().applyQuaternion(rx(to).multiply(new V.Quaternion().setFromEuler(new V.Euler(0, -cv[0], cv[1], "YXZ")))));
  };
  const hipY = P.ank + leg * 0.991 - hT.y, sT = som(-0.05, -0.06), pz = zA + 0.05, muslo = M ? 0.12 : 0.113;
  const rod = (hip) => {
    const a = v(hT.x, hT.y, hT.z).add(hip), f = v(w, P.ank, zA), d = f.clone().sub(a), D = Math.min(d.length(), leg * 0.9995);
    d.normalize();
    const x = (LT * LT - LC * LC + D * D) / (2 * D), h = Math.sqrt(Math.max(0, LT * LT - x * x)), n = v(Math.sin(g), 0, Math.cos(g));
    n.addScaledVector(d, -n.dot(d)).normalize();
    return { a, f, k: a.clone().addScaledVector(d, x).addScaledVector(n, h) };
  };
  const hT1 = v(0, hipY, pz), lin = (hip, Y) => {
    const { a, f, k } = rod(hip), u = ss(-0.05, 0.05, Y - k.y);
    return (M ? 8e-3 : 0.034) * gs(Y - k.y, 0, 0.07) + (f.z + (k.z - f.z) * cl((Y - f.y) / (k.y - f.y), 0, 1.1) + (M ? 0.07 : 0.084)) * (1 - u) + (k.z + (a.z - k.z) * cl((Y - k.y) / (a.y - k.y), -0.1, 1) + muslo) * u;
  };
  let bzT = 0.06, Yt = 0.7;
  for (let i = 0; i < 30; i++) {
    const S = sT.clone().add(hT1), dx = S.x - agar, dz = S.z - bzT;
    Yt = S.y - Math.sqrt(LM * LM - dx * dx - dz * dz);
    bzT = lin(hT1, Yt);
  }
  const bar = (p) => 0.045 + (bzT - 0.045) * ss(0.4, 1, p), con = (Y, p, th, bz) => {
    const pe = th * 1.02 + 0.01 * ss(0, 0.3, th + 0.06), S = som(pe, th), k = ss(0.3, 1, p), sz = (bz + 0.035) * (1 - k) + (sT.z + pz) * k, dx = S.x - agar, dz = sz - bz;
    return { hip: v(0, Y + Math.sqrt(LM * LM - dx * dx - dz * dz) - S.y, sz - S.z), pe, th, bz };
  };
  const ext = (hip) => v(hT.x, hT.y, hT.z).add(hip).distanceTo(v(w, P.ank, zA)), bis = (f) => {
    let a = -0.06, b = 1.3;
    for (let j = 0; j < 24; j++) {
      const m = (a + b) / 2;
      if (f(m)) a = m;
      else b = m;
    }
    return (a + b) / 2;
  }, NT = 60;
  let tT = [], tB = [];
  for (let i = 0; i <= NT; i++) {
    const p = 1 - (1 - i / NT) ** 2, Y = R + (Yt - R) * p, b0 = bar(p), t1 = bis((m) => lin(con(Y, p, m, b0).hip, Y) > b0), t2 = bis((m) => ext(con(Y, p, m, b0).hip) < leg * (0.9905 - 0.22 * (1 - p) * (1 - p) - 0.03 * (1 - p)));
    const th = i === NT ? -0.06 : p > 0.45 ? Math.min(t1, t2) : t1;
    let bz = b0;
    for (let j = 0; j < 8; j++) bz += Math.max(0, lin(con(Y, p, th, bz).hip, Y) - bz) * 0.6;
    tT.push(th);
    tB.push(Math.min(bz, 0.14));
  }
  const lisa = (x, n) => {
    for (let k = 0; k < n; k++) x = x.map((y, i) => i && i < NT ? (x[i - 1] + 2 * y + x[i + 1]) / 4 : y);
    return x;
  };
  tT = lisa(tT, 16);
  tB = lisa(tB, 16);
  P.tab = [tT, tB];
  const lee = (x, p) => {
    const u = (1 - Math.sqrt(1 - cl(p))) * NT, i = Math.min(NT - 1, u | 0), f = u - i, g2 = (j) => x[Math.max(0, Math.min(NT, j))], c = g2(i - 1), d = g2(i), e = g2(i + 1), h = g2(i + 2);
    return d + 0.5 * f * (e - c + f * (2 * c - 5 * d + 4 * e - h + f * (3 * (d - e) + h - c)));
  }, sol = (Y, p) => con(Y, p, lee(tT, p), lee(tB, p) + (M ? 0.016 : 0.026) * gs(p, M ? 0.68 : 0.76, 0.17) + (M ? 0 : 0.022) * gs(p, 0.4, 0.13));
  P.holg = () => {
    let m = 9;
    for (let i = 0; i <= NT; i++) {
      const p = i / NT, Y = R + (Yt - R) * p, s = sol(Y, p);
      m = Math.min(m, s.bz - lin(s.hip, Y));
    }
    return m;
  };
  return { T, pose(t) {
    t = (t % T + T) % T;
    const q0 = 1 - pr(t), p = 1 - q0 * q0 * 1.16 / (Math.max(0, q0) + 0.16), L = car(t), vp = (pr(t + 0.03) - pr(t - 0.03)) / 0.06;
    let e = 0;
    for (const [a, u, h, b, du] of reps) e = Math.max(e, ss(a + 0.1, a + TE, t) * (1 - ss(a + TE + u * 0.9, a + TE + u + 0.15, t)) * (0.55 + 0.45 * du));
    let rs = 0.4 + 0.25 * Math.sin(t * 2 * PI * 5 / T);
    for (const [a, u, h, b] of reps) {
      const k = ss(a - 0.7, a - 0.05, t) * (1 - ss(a + TE + u + h + b - 0.1, a + TE + u + h + b + 0.35, t));
      rs = rs * (1 - k) + k;
    }
    {
      const k = ss(12.9, 13.5, t) * (1 - ss(14.6, T, t));
      rs = rs * (1 - k) + k * (0.5 + 0.5 * Math.sin((t - 13) * 5.2));
    }
    const s1 = Math.sin(t * 2 * PI * 4 / T), s2 = Math.sin(t * 2 * PI * 6 / T + 1), Y = R + (Yt - R) * p + (9e-3 * L + e * Math.sin(t * 29) * 9e-4) * (1 - p), { hip, th, pe, bz } = sol(Y, p), su = 1 - ss(0, 0.1, p), des = ss(12.9, 13.6, t) * (1 - ss(14.5, T, t));
    const q = { ca: hip, pe, to: th, res: rs, la: s2 * 2e-3, cb: th * 0.4 + 0.02 - 0.16 * su * L + des * 0.18, gc: s1 * 0.02 * (1 - e), lc: s2 * 0.015 * (1 - e), cv, ci: 1 };
    const il = e * 6e-3 * Math.sin(t * 2.3);
    for (const [N, s] of [["_l", 1], ["_r", -1]]) {
      q["f" + N] = { x: w, z: zA, g, ro: g + 0.05 * e * gs(p, 0.3, 0.2) * Math.sin(t * 7 + s), t: 0 };
      const gp = v(s * agar, Y + s * il * agar, bz), So = som(pe, th).add(hip), pal = v(0, 0, -1), pn = pal.clone(), dir = v();
      So.x *= s;
      for (let i = 0; i < 5; i++) {
        dir.copy(gp).addScaledVector(pn, -kP).sub(So).normalize();
        pn.copy(pal).addScaledVector(dir, -pal.dot(dir)).normalize();
      }
      q["m" + N] = { p: gp.clone().addScaledVector(dir, -kH).addScaledVector(pn, -kP), q: P.marco(dir, pal).multiply(P.marco(v(s, 0, 0), v(0, -1, 0)).invert()) };
      q["co" + N] = v(s * 0.45, 0, -1);
    }
    return { q, barra: v(0, Y, bz), giro: il, d: 1 - p, e, flex: -0.0165 * L - cl(vp * 16e-4, -3e-3, 3e-3) };
  } };
}

/* Comba, jumping jacks y abdominales mariposa. */
import * as V from "three";
import { pch } from "./sentadilla.js";
import { hombro } from "./libre.js";
const v = (x = 0, y = 0, z = 0) => new V.Vector3(x, y, z), PI = Math.PI, G = 9.81, cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ss = (a, b, x) => {
  x = cl((x - a) / (b - a));
  return x * x * (3 - 2 * x);
}, gs = (x, m, s) => Math.exp(-((x - m) ** 2) / (2 * s * s)), rx = (a) => new V.Quaternion().setFromEuler(new V.Euler(a, 0, 0));
const mano = (P, s, dir, pal) => P.marco(dir, pal).multiply(P.marco(v(s, 0, 0), v(0, -1, 0)).invert());
function saltos(J, T) {
  const L = [...J.map((j) => ({ ...j, a: j.a - T })), ...J, ...J.map((j) => ({ ...j, a: j.a + T }))];
  return (t) => {
    let i = 0;
    while (i < L.length - 1 && L[i + 1].a - L[i + 1].v / 2 <= t) i++;
    const j = L[i], n = L[i + 1] || j, fin = j.a + j.v / 2;
    if (t <= fin) {
      const x = t - j.a;
      return { y: G * (j.v * j.v / 4 - x * x) / 2, aire: 1, i, j, k: (x + j.v / 2) / j.v };
    }
    const c = n.a - n.v / 2 - fin, s = (t - fin) / c, m0 = -G * j.v / 2 * c, m1 = G * n.v / 2 * c;
    return { y: m0 * (s * s * s - 2 * s * s + s) + m1 * (s * s * s - s * s), aire: 0, i, j, n, k: s };
  };
}
const pies = (P, q, o) => {
  const { R0 } = P;
  for (const [L, s] of [["_l", 1], ["_r", -1]]) {
    q["f" + L] = { x: o.x, y: o.y, z: -0.05, g: o.g, t: o.t + (s > 0 ? 0.015 : -0.015) };
    q["ro" + L] = v(s * Math.sin(o.ro ?? o.g), 0, Math.cos(o.ro ?? o.g));
  }
};
const altura = (P, x, t) => {
  const { R0, LT, LC } = P, leg = (LT + LC) * 0.985, tb = v().subVectors(R0.foot_l.p, R0.ball_l.p).applyQuaternion(rx(t)), hx = R0.thigh_l.p.x;
  return R0.ball_l.p.y + tb.y + Math.sqrt(leg * leg - (x - hx) ** 2) - (R0.thigh_l.p.y - R0.pelvis.p.y);
};
const JC = [], PS = [];
{
  let a = 0.3;
  for (let i = 0; i < 16; i++) {
    const d = i >= 8 && i < 14;
    JC.push({ a, v: d ? 0.43 : 0.235, d });
    if (d) PS.push(a - 0.14, a + 0.14);
    else PS.push(a);
    const nd = i + 1 >= 8 && i + 1 < 14;
    a += d && nd ? 0.56 : d !== nd ? 0.6 : 0.47;
  }
  JC.T = a - 0.3;
}
export const TCO = JC.T;
const sC = saltos(JC, TCO), fase = (() => {
  const n = PS.length, k = [];
  for (let r = -1; r <= 1; r++) PS.forEach((t2, i) => k.push([t2 + r * TCO, (i + r * n) * 2 * PI]));
  const t = k.map((a) => a[0]), y = k.map((a) => a[1]), m = t.map((_, i) => {
    if (!i || i === t.length - 1) return 2 * PI / 0.47;
    const d0 = (y[i] - y[i - 1]) / (t[i] - t[i - 1]), d1 = (y[i + 1] - y[i]) / (t[i + 1] - t[i]);
    return 2 * d0 * d1 / (d0 + d1);
  });
  return (x) => {
    let i = 0;
    while (i < t.length - 2 && t[i + 1] < x) i++;
    const h = t[i + 1] - t[i], s = (x - t[i]) / h, a = s * s, b = a * s;
    return y[i] * (2 * b - 3 * a + 1) + h * m[i] * (b - 2 * a + s) + y[i + 1] * (3 * a - 2 * b) + h * m[i + 1] * (b - a);
  };
})();
export function comba(P) {
  const { M, R0, LU, LF } = P, som = hombro(P), x = P.hipx * 0.72, kH = 0.088 * (M ? 1 : 0.86), kP = 0.031 * (M ? 1 : 0.88), H0 = altura(P, x, 0.36);
  return { T: TCO, pose(t) {
    t = (t % TCO + TCO) % TCO;
    const S = sC(t), dob = 0.5 * (Math.tanh((t - (JC[8].a - 0.42)) * 9) - Math.tanh((t - (JC[13].a + 0.34)) * 9)), f = fase(t), s1 = Math.sin(t * 2 * PI * 3 / TCO), s2 = Math.sin(t * 2 * PI * 5 / TCO + 1), fl = S.aire ? Math.sin(PI * S.k) : 0, co = S.aire ? 0 : Math.sin(PI * S.k);
    const y = S.y, pe = 0.05 + 0.05 * co + 0.05 * dob, to = 0.05 + 0.04 * co + 0.05 * dob - 0.02 * fl, cv = [0.05, 0.03 + 0.05 * co], So = som(pe, to, cv), hip = v(s1 * 8e-3, H0 + y, -0.055 + 0.012 - 0.25 * Math.max(0, -y) + 0.01 * dob), q = { ca: hip, pe, to, res: 0.5 + 0.5 * Math.sin(t * 2 * PI * 9 / TCO), la: s2 * 0.01, gp: s1 * 0.03, gi: s2 * 0.02, cb: 0.02 + 0.03 * co, gc: s1 * 0.05, lc: s2 * 0.015, cv, ci: 1 };
    pies(P, q, { x, y: Math.max(0, y) * 0.97 + 0.012 * fl, g: 0.12, t: 0.36 - 0.2 * co + 0.22 * fl });
    const A = {};
    for (const [L, s] of [["_l", 1], ["_r", -1]]) {
      const a = f + 0.35 + (s > 0 ? 0 : 0.12), r = 0.03 - 8e-3 * dob, wr = v(s * ((M ? 0.36 : 0.29) + 0.02 * dob + 6e-3 * s2 * s), H0 + y + (M ? 0.085 : 0.125) + 0.018 * co - Math.cos(a) * r, 0.085 - Math.sin(a) * r * 1.2 + 0.02 * dob), dir = v(s * 0.72, -0.2 - 0.16 * Math.cos(a), 0.72 - 0.14 * Math.sin(a)).normalize(), pal = v(0, 1, 0.12), pn = pal.clone().addScaledVector(dir, -pal.dot(dir)).normalize(), eje = v().crossVectors(pn, dir).multiplyScalar(s).normalize();
      q["m" + L] = { p: wr, q: mano(P, s, dir, pal) };
      q["co" + L] = v(s * 0.25, -0.75, -0.8);
      const c = wr.clone().addScaledVector(dir, kH).addScaledVector(pn, kP);
      A[L] = { c, eje, p: c.clone().addScaledVector(eje, 0.105) };
    }
    return { q, d: 0, e: 0.3 * dob, giro: 0, flex: 0, soga: { A, f, w: (fase(t + 0.01) - fase(t - 0.01)) / 0.02, sube: y, M } };
  } };
}
const curva = (o, f) => {
  const a = o.A._l.p, b = o.A._r.p, cy = (a.y + b.y) / 2, ab = cy - 9e-3, ar = (o.M ? 2.06 : 2.03) + Math.max(0, o.sube) - cy, p = [];
  for (let i = 0; i <= 40; i++) {
    const k = i / 40, s = Math.pow(Math.sin(PI * k), 0.62), g = f + 0.5 * (1 - s), c = Math.cos(g), R = (ab * (1 + c) + ar * (1 - c)) / 2 * s, w = 0.5 - 0.5 * Math.cos(PI * k), xx = a.x + (b.x - a.x) * (k * 0.55 + w * 0.45);
    p.push(v(xx * (1 + 0.12 * Math.sin(PI * k * 2) ** 2), a.y + (b.y - a.y) * k - c * R, a.z + (b.z - a.z) * k - Math.sin(g) * R * 0.92));
  }
  return p;
};
export function cuerda(color) {
  const g = new V.Group(), mt = new V.MeshStandardMaterial({ color, roughness: 0.45 }), me = new V.MeshStandardMaterial({ color: "#26272d", roughness: 0.5 }), so = new V.Mesh(new V.BufferGeometry(), mt), es = new V.Mesh(new V.BufferGeometry(), new V.MeshBasicMaterial({ color, transparent: true, vertexColors: true, side: V.DoubleSide, depthWrite: false })), ma = [0, 1].map(() => {
    const o = new V.Mesh(new V.CapsuleGeometry(0.0125, 0.13, 6, 12), me);
    o.castShadow = true;
    g.add(o);
    return o;
  });
  so.castShadow = true;
  so.frustumCulled = es.frustumCulled = false;
  g.add(so, es);
  const ix = [], NS = 6;
  for (let j = 0; j < NS; j++) for (let i = 0; i < 40; i++) {
    const a = j * 41 + i;
    ix.push(a, a + 1, a + 41, a + 1, a + 42, a + 41);
  }
  return { g, pon(o) {
    const pts = curva(o, o.f);
    so.geometry.dispose();
    so.geometry = new V.TubeGeometry(new V.CatmullRomCurve3(pts), 72, 48e-4, 6);
    ["_l", "_r"].forEach((L, i) => {
      const { c, eje } = o.A[L];
      ma[i].position.copy(c).addScaledVector(eje, 0.02);
      ma[i].quaternion.setFromUnitVectors(v(0, 1, 0), eje);
    });
    const ps = [], cs = [], b = Math.min(0.9, o.w * 0.028);
    for (let j = 0; j <= NS; j++) {
      for (const p of curva(o, o.f - b * j / NS)) {
        ps.push(p.x, p.y, p.z);
        cs.push(1, 1, 1, 0.3 * (1 - j / NS) ** 1.6);
      }
    }
    es.geometry.dispose();
    const ge = new V.BufferGeometry();
    ge.setAttribute("position", new V.Float32BufferAttribute(ps, 3));
    ge.setAttribute("color", new V.Float32BufferAttribute(cs, 4));
    ge.setIndex(ix);
    es.geometry = ge;
  } };
}
const NJ = 8, CJ = 1.04;
export const TJ = NJ * CJ;
const JJ = [];
for (let i = 0; i < NJ * 2; i++) JJ.push({ a: 0.26 + i * CJ / 2, v: i % 2 ? 0.2 : 0.25, ab: !(i % 2) });
const sJ = saltos(JJ, TJ);
export function jacks(P) {
  const { M, LU, LF } = P, som = hombro(P), LB = (LU + LF) * 0.984, x0 = P.hipx * 0.95, x1 = M ? 0.37 : 0.33;
  return { T: TJ, pose(t) {
    t = (t % TJ + TJ) % TJ;
    const S = sJ(t), j = S.j, fl = S.aire ? Math.sin(PI * S.k) : 0, co = S.aire ? 0 : Math.sin(PI * S.k), ab = S.aire ? j.ab ? ss(0, 1, S.k) : 1 - ss(0, 1, S.k) : j.ab ? 1 : 0, x = x0 + (x1 - x0) * ab, s1 = Math.sin(t * 2 * PI * 2 / TJ), s2 = Math.sin(t * 2 * PI * 3 / TJ + 1);
    const fa = (t - 0.26) / CJ * 2 * PI, u = 0.5 - 0.5 * Math.cos(fa + 0.55 * Math.sin(fa) * 0.35 + PI / 2 - 0.35), U = cl(u * 1.03 - 0.015), ph = 0.13 + 3.13 * U, cv = [0.02 - 0.1 * U, 0.02 + 0.4 * ss(0.35, 1, U)];
    const pe = 0.04 + 0.05 * co, to = 0.03 + 0.05 * co - 0.03 * U, So = som(pe, to, cv), H0 = altura(P, x1, 0.3) * ab + altura(P, x0, 0.3) * (1 - ab), hip = v(s1 * 6e-3, H0 + S.y * (S.aire ? 1 : 0.7), -0.045 - 0.2 * Math.max(0, -S.y)), q = { ca: hip, pe, to, res: 0.5 + 0.5 * Math.sin(t * 2 * PI * 6 / TJ), la: s1 * 8e-3, gp: 0, gi: s2 * 0.015, cb: 0 - 0.06 * U, gc: s2 * 0.03, lc: s1 * 0.012, cv, ci: 0.12, pul: -0.15 };
    pies(P, q, { x, y: Math.max(0, S.y) * 0.97 + 0.01 * fl, g: 0.1 + 0.22 * ab, ro: 0.06 + 0.3 * ab, t: 0.3 - 0.2 * co + 0.2 * fl });
    for (const [L, s] of [["_l", 1], ["_r", -1]]) {
      const a = ph + 0.02 * s2 * s, sh = v(s * So.x + hip.x, So.y + hip.y, So.z + hip.z), d = v(s * Math.sin(a), -Math.cos(a), 0.1 + 0.05 * Math.sin(a)).normalize(), e1 = v(0, 0, -1).addScaledVector(d, d.z).normalize(), e2 = v(-s * Math.cos(a) * -1, -Math.sin(a), 0);
      e2.set(s * -Math.cos(a), -Math.sin(a), 0).addScaledVector(d, -e2.dot(d)).normalize();
      const r = 0.25 + 2.25 * ss(0.05, 1, U), po = e1.clone().multiplyScalar(Math.cos(r)).addScaledVector(e2, Math.sin(r)), pal = e2.clone().multiplyScalar(Math.cos(r)).addScaledVector(e1, -Math.sin(r));
      q["m" + L] = { p: sh.addScaledVector(d, LB), q: mano(P, s, d.clone().addScaledVector(pal, 0.1).normalize(), pal) };
      q["co" + L] = po;
    }
    return { q, d: 0, e: 0, giro: 0, flex: 0 };
  } };
}
const RA = [[0.5, 0.78, 0.1, 0.8, 0], [2.4, 0.78, 0.1, 0.8, 0.1], [4.3, 0.82, 0.1, 0.84, 0.3], [6.3, 0.9, 0.12, 0.9, 0.55], [8.5, 1.45, 0.2, 1.05, 1]];
export const TA = 12.4;
const ka = [[0, 0]], kb = [[0, 0]];
for (const [a, u, h, b, d] of RA) {
  ka.push([a + 0.1, 0], [a + 0.1 + (u - 0.1) * 0.3, 0.13], [a + 0.1 + (u - 0.1) * (0.62 + 0.03 * d), 0.58 - 0.06 * d], [a + u, 1], [a + u + h, 1]);
  const q = a + u + h;
  ka.push([q + b * 0.35, 0.72], [q + b * 0.75, 0.2], [q + b, 0]);
  kb.push([a, 0], [a + u * 0.4, 0.42], [a + u * 0.95, 1], [a + u + h * 0.8, 1], [q + b * 0.55, 0.5], [q + b + 0.08, 0]);
}
ka.push([TA, 0]);
kb.push([TA, 0]);
const cu = pch(ka), br = pch(kb);
export function abdominales(P) {
  const { M, LU, LF, LT, LC, R0 } = P, som = hombro(P), LB = (LU + LF) * 0.985, yh = M ? 0.116 : 0.1, OZ = 0.3, pz = (LT + LC) * (M ? 0.46 : 0.43);
  return { T: TA, pose(t) {
    t = (t % TA + TA) % TA;
    const u = cu(t), w0 = br(t), cur = cu(t + 0.1);
    let e = 0;
    for (const [a, uu, h, b, d] of RA) e = Math.max(e, ss(a, a + 0.2, t) * (1 - ss(a + uu * 0.8, a + uu + 0.1, t)) * (0.35 + 0.65 * d));
    let rs = 0.5 + 0.3 * Math.sin(t * 2 * PI * 4 / TA);
    for (const [a, uu, h, b] of RA) {
      const k = ss(a - 0.25, a, t) * (1 - ss(a + uu * 0.5, a + uu, t));
      rs = rs * (1 - k) + k;
    }
    {
      const k = ss(11, 11.4, t) * (1 - ss(11.9, TA, t));
      rs = rs * (1 - k) + k * (0.5 + 0.5 * Math.sin((t - 11) * 5.6));
    }
    const s1 = Math.sin(t * 2 * PI * 3 / TA), tem = e * Math.sin(t * 26) * 3e-3;
    const pe = -1.5 + 1.36 * ss(0.12, 1, u) + tem, to = -1.535 + (M ? 2.2 : 2.42) * (0.25 * Math.sin(Math.min(1, u * 1.6) * PI / 2) + 0.75 * u) + tem, lo = 0.1 * Math.sin(PI * cl(u)), cv = [0.02 + 0.2 * ss(0.6, 1, u), 0.34 * (1 - ss(0.1, 0.7, w0))];
    const So = som(pe, to, cv), hip = v(0, yh + 0.012 * Math.sin(PI * u), 0), q = { ca: hip, pe, to, res: rs, la: 0, gp: 0, gi: s1 * 0.01, cb: to + 0.02 + 0.3 * Math.sin(PI * cl(cur * 0.9 + 0.02)) * (1 - 0.4 * u) + 0.12 * u, gc: s1 * 0.03, lc: 0, cv, ci: 0.16, pul: -0.1 };
    const w = -0.06 + 3.5 * w0;
    for (const [L, s] of [["_l", 1], ["_r", -1]]) {
      const sh = v(s * So.x, So.y, So.z).add(hip), d = v(s * (0.1 - 0.22 * ss(0.5, 1, w0)), Math.sin(w), -Math.cos(w)).normalize();
      let p = sh.clone().addScaledVector(d, LB);
      const ym = 0.05;
      if (p.y < ym) {
        const dy = (ym - sh.y) / LB, hz = Math.sqrt(Math.max(0.01, 1 - dy * dy - d.x * d.x));
        d.set(d.x, dy, Math.sign(d.z) * hz).normalize();
        p = sh.clone().addScaledVector(d, LB);
      }
      {
        const k = ss(0.45, 1, w0) * ss(0.35, 1, u);
        if (k > 0) {
          const o = v(s * 0.1, M ? 0.17 : 0.155, pz + 0.1).sub(sh), lo2 = Math.min(o.length(), LB);
          d.lerp(o.normalize(), k).normalize();
          p = sh.clone().addScaledVector(d, LB + (lo2 - LB) * k);
        }
      }
      const ww = Math.atan2(d.y, -d.z), pp = v(0, Math.cos(ww), Math.sin(ww)), pal = v(-s * 0.55, 0, 0).addScaledVector(pp, 0.85);
      q["m" + L] = { p: p.add(v(0, 0, 0)), q: mano(P, s, d.clone().addScaledVector(pp, 0.08).normalize(), pal) };
      q["co" + L] = pp.clone().multiplyScalar(0.75).add(v(s * 0.66, 0, 0));
      q["f" + L] = { an: v(s * (M ? 0.078 : 0.07), M ? 0.092 : 0.083, pz + OZ), q: new V.Quaternion().setFromEuler(new V.Euler(0.1, s * 0.1, -s * 1.2, "YXZ")) };
      q["ro" + L] = v(s * 1, 0.42, -0.1);
    }
    for (const k of ["m_l", "m_r"]) q[k].p.z += OZ;
    hip.z += OZ;
    return { q, d: u, e, giro: 0, flex: 0, giroY: 1.2 };
  } };
}

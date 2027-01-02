/* Andar, correr, trail, senderismo, bici y natación, con su material. */
import * as V from "three";
import { clip, postura, fk, ESP } from "./clips.js";
import { hombro } from "./libre.js";
const v = (x = 0, y = 0, z = 0) => new V.Vector3(x, y, z), PI = Math.PI, cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ss = (a, b, x) => {
  x = cl((x - a) / (b - a));
  return x * x * (3 - 2 * x);
};
export { ss, rx, ry, rz, mod };
const rx = (a) => new V.Quaternion().setFromAxisAngle(v(1, 0, 0), a), ry = (a) => new V.Quaternion().setFromAxisAngle(v(0, 1, 0), a), rz = (a) => new V.Quaternion().setFromAxisAngle(v(0, 0, 1), a), mod = (a, b) => (a % b + b) % b;
export const mano = (P, s, dir, pal) => P.marco(dir, pal).multiply(P.marco(v(s, 0, 0), v(0, -1, 0)).invert());
export const agarra = (P, s, c, dir, pal) => {
  const kH = 0.088 * (P.M ? 1 : 0.86), kP = 0.031 * (P.M ? 1 : 0.88);
  dir = dir.clone().normalize();
  const pn = pal.clone().addScaledVector(dir, -pal.dot(dir)).normalize();
  return { p: c.clone().addScaledVector(dir, -kH).addScaledVector(pn, -kP), q: mano(P, s, dir, pn) };
};
export function pisada(P, C, f) {
  const { R0 } = P, N = C.T * 120 | 0, pts = (pos, g, L) => [[pos["foot" + L], g["foot" + L], v(0, -R0.foot_l.p.y, -0.05)], [pos["ball" + L], g["ball" + L], v(0, -R0.ball_l.p.y, 0)], [pos["ball" + L], g["ball" + L], v(0, -R0.ball_l.p.y, 0.07)]].map(([p, q, o]) => o.clone().applyQuaternion(q).add(p));
  const F = [];
  for (let i = 0; i < N; i++) {
    const { g, ca } = C.lee(i / N * C.T, f), pos = fk(P, ca, g);
    F.push([...pts(pos, g, "_l"), ...pts(pos, g, "_r")]);
  }
  const mi = F.map((a) => {
    let k = 0;
    a.forEach((p, i) => {
      if (p.y < a[k].y) k = i;
    });
    return k;
  }), M0 = Math.min(...F.map((a, i) => a[mi[i]].y)), al = F.map((a, i) => a[mi[i]].y - M0), ve = F.map((a, i) => {
    if (al[i] > 0.03) return null;
    const b = F[(i + 1) % N];
    return a[mi[i]].z - b[mi[i]].z;
  });
  const ok = ve.map((x, i) => x != null && x > 0 ? i : -1).filter((i) => i >= 0), vs = ve.map((x, i) => {
    if (x != null && x > 0) return x;
    let a = 1, b = 1;
    while (!(ve[mod(i - a, N)] > 0)) a++;
    while (!(ve[mod(i + b, N)] > 0)) b++;
    return (ve[mod(i - a, N)] * b + ve[mod(i + b, N)] * a) / (a + b);
  }), sm = vs.map((_, i) => {
    let s = 0, w = 0;
    for (let k = -5; k <= 5; k++) {
      const g = Math.exp(-k * k / 8);
      s += vs[mod(i + k, N)] * g;
      w += g;
    }
    return s / w;
  }), ac = [0];
  sm.forEach((x) => ac.push(ac[ac.length - 1] + x));
  const S = ac[N], yo = al.map((a) => -M0 - ss(0.05, 0.015, a) * a);
  const le = (A, x) => {
    const i = Math.floor(x), u = x - i;
    return A[i % N] * (1 - u) + A[(i + 1) % N] * u;
  };
  return { S, vel: S / C.T, y: (t) => le(yo, mod(t / C.T, 1) * N), s: (t) => {
    const c = Math.floor(t / C.T), x = (t / C.T - c) * N, i = Math.min(N - 1, Math.floor(x));
    return c * S + ac[i] + (ac[i + 1] - ac[i]) * (x - i);
  } };
}
const inclina = (g, a) => {
  for (const [n, k] of [["spine_01", 0.35], ["spine_02", 0.7], ["spine_03", 1], ["clavicle_l", 1], ["clavicle_r", 1], ["upperarm_l", 1], ["upperarm_r", 1], ["lowerarm_l", 1], ["lowerarm_r", 1], ["hand_l", 1], ["hand_r", 1], ["neck_01", 0.5], ["Head", 0.15]]) g[n].premultiply(rx(a * k));
};
function cuesta(P, q, p, baja) {
  if (!p) return;
  const r = rx(-p);
  for (const L of ["_l", "_r"]) {
    const f = q["f" + L];
    f.an.applyQuaternion(r);
    f.q = r.clone().multiply(f.q);
    f.qb = r.clone().multiply(f.qb);
  }
  q.ca.y -= baja;
}
const sobre = (P, k, base, o = {}) => {
  const f = o.f, C = clip(P, k), S = pisada(P, C, f), r = o.ritmo || 1;
  return { T: C.T / r, S, C, pose(t) {
    const u = t * r, { g, ca } = C.lee(u, f);
    const p = typeof o.pend === "function" ? o.pend() : o.pend;
    if (o.incl) inclina(g, typeof o.incl === "function" ? o.incl() : o.incl);
    ca.y += S.y(u);
    const q = postura(P, g, ca, { ci: o.ci ?? 0.35 });
    cuesta(P, q, p, typeof o.baja === "function" ? o.baja() : o.baja || 0);
    if (p) {
      const d = p * 0.25;
      q.ca.z += d * 0.2;
    }
    return { q, giro: 0, flex: 0, base, s: S.s(u), giroY: o.gy ?? 1.05 };
  } };
};
export const PEND = 0.17, PENDT = 0.1;
export const andar = (P) => sobre(P, "andar", "paseo", { ci: 0.3 });
export const correr = (P) => sobre(P, "trote", "pista", { ci: 0.75 });
export const trail = (P) => sobre(P, "trote", "montet", { ci: 0.75, pend: PENDT, baja: 0.02, incl: 0.06, ritmo: 0.95 });
export const pendiente = { valor: 0 };
/** Andar con bastones por una cuesta que cambia: la sierra del año. */
export const sierra = (P) => senderismo(P, { pend: () => pendiente.valor, baja: () => Math.abs(pendiente.valor) * 0.2, incl: () => 0.06 + Math.max(0, pendiente.valor) * 0.65, base: "sierra", gy: 0 });
export function senderismo(P, o = { pend: PEND, baja: 0.035, incl: 0.17, base: "monte" }) {
  const { M, R0 } = P, B = sobre(P, "andar", o.base, { ...o, ritmo: 0.86 }), T = B.T, Lb = M ? 1.14 : 1.1, kd = 0.56;
  const ini = {};
  for (const [L, op] of [["_l", "_r"], ["_r", "_l"]]) {
    let b = -9, tb = 0;
    for (let i = 0; i < 120; i++) {
      const t = i / 120 * T, f = B.pose(t).q["f" + op].an.z;
      if (f > b) {
        b = f;
        tb = t;
      }
    }
    ini[L] = tb + 0.04 * T;
  }
  return { T, pose(t) {
    const r = B.pose(t), q = r.q, Bt = {}, pe = typeof o.pend === "function" ? o.pend() : o.pend, tan = Math.tan(pe), cos = Math.cos(pe);
    for (const [L, s] of [["_l", 1], ["_r", -1]]) {
      const n = Math.floor((t - ini[L]) / T), t0 = ini[L] + n * T, u = (t - t0) / T, s0 = B.S.s(t0 * 0.86), z0 = 0.2, mo = (x) => z0 - (B.S.s(x * 0.86) - s0) * cos;
      let zt, h = 0;
      if (u < kd) zt = mo(t);
      else {
        const k = (u - kd) / (1 - kd), a2 = mo(t0 + kd * T), vz = (mo(t0 + kd * T) - mo(t0 + kd * T - 0.01)) / 0.01 * (1 - kd) * T, vf = (mo(t0 + 0.01) - mo(t0)) / 0.01 * (1 - kd) * T, k2 = k * k, k3 = k2 * k;
        zt = a2 * (2 * k3 - 3 * k2 + 1) + vz * (k3 - 2 * k2 + k) + z0 * (3 * k2 - 2 * k3) + vf * (k3 - k2);
        h = 0.13 * Math.sin(PI * k) ** 2;
      }
      const ph = (t - ini[L]) / T * 2 * PI, zh = 0.235 + 0.115 * Math.cos(ph - 0.25), xh = s * (M ? 0.315 : 0.27), xt = s * (M ? 0.37 : 0.33), yt = zt * tan + h, dy = Math.sqrt(Lb * Lb - (zh - zt) ** 2 - (xh - xt) ** 2), c = v(xh, yt + dy, zh), ti = v(xt, yt, zt), e = c.clone().sub(ti).normalize(), pal = v(-s, 0, -0.12), dir = v().crossVectors(e, v(-1, 0, 0)).normalize();
      dir.addScaledVector(e, -0.12).addScaledVector(v(-s, 0, 0), 0.12);
      const a = agarra(P, s, c, dir, pal);
      q["m" + L] = a;
      q["co" + L] = v(s * 0.45, -0.7, -0.65);
      Bt[L] = { c, ti, e };
    }
    q.ci = 1;
    q.pul = 0.85;
    return { ...r, q, bastones: Bt, mochila: 1 };
  } };
}
const RU = 0.335, CR = 0.17, YB = 0.28;
export function bici(P) {
  const { M, R0, LT, LC, LU, LF } = P, som = hombro(P), hT = v().subVectors(R0.thigh_l.p, R0.pelvis.p), pe = 0.42, to = 0.78, cv = [0.16, 0.02], xp = 0.118, fz = R0.ball_l.p.z - R0.foot_l.p.z, tb = v().subVectors(R0.foot_l.p, R0.ball_l.p), W = 2 * PI * 84 / 60, T = 2 * PI / W, an = 73.5 * PI / 180;
  const ped = (a) => ({ y: YB - CR * Math.cos(a), z: CR * Math.sin(a) * -1 }), tob = (a) => 0.2 + 0.16 * Math.sin(a + 0.6), tobo = (a) => {
    const p = ped(a), t = tob(a), d2 = tb.clone().applyQuaternion(rx(t));
    return v(0, p.y + 0.012 + R0.ball_l.p.y + d2.y, p.z + d2.z);
  };
  let D = 0.8;
  for (let k = 0; k < 30; k++) {
    const h = v(0, YB + D * Math.sin(an), -D * Math.cos(an));
    let m = 0;
    for (let i = 0; i < 48; i++) m = Math.max(m, h.distanceTo(tobo(i / 48 * 2 * PI)));
    D += ((LT + LC) * 0.968 - m) * 0.8;
  }
  const hip = v(0, YB + D * Math.sin(an), -D * Math.cos(an)), off = hT.clone().setX(0).applyQuaternion(rx(pe)), ca0 = hip.clone().sub(off), So = som(pe, to, cv).add(ca0), d = v(0, -0.66, 0.75).normalize(), xg = M ? 0.29 : 0.26, re = (LU + LF) * 0.962, mu = v(xg, So.y, So.z).addScaledVector(d, Math.sqrt(re * re - (xg - So.x) ** 2)), dir = v(-0.1, -0.42, 0.9).normalize(), pal = v(0, -0.9, -0.42), kH = 0.088 * (M ? 1 : 0.86), kP = 0.031 * (M ? 1 : 0.88), pn = pal.clone().addScaledVector(dir, -pal.dot(dir)).normalize(), gr = mu.clone().addScaledVector(dir, kH).addScaledVector(pn, kP);
  P.bici = { hip, gr, M, cas: 0 };
  const vel = 4.6;
  return { T: T * 4, pose(t) {
    const a = t * W, q = { ca: ca0.clone().add(v(7e-3 * Math.sin(a), 3e-3 * Math.cos(2 * a), 0)), pe, to: to + 0.012 * Math.sin(2 * a), la: 0.022 * Math.sin(a), gp: 0.03 * Math.sin(a + 0.4), gi: -0.02 * Math.sin(a), cb: 0.04 + 0.015 * Math.sin(2 * a + 0.6), gc: 0.02 * Math.sin(a * 0.5), lc: -0.02 * Math.sin(a), cv, ci: 1, pul: 0.9, res: 0.5 + 0.5 * Math.sin(t * 2 * PI / (T * 2)) };
    for (const [L, s, f] of [["_l", 1, 0], ["_r", -1, PI]]) {
      const p = ped(a + f);
      q["f" + L] = { x: xp, y: p.y + 0.012, z: p.z - fz, g: 0.02, t: tob(a + f) };
      q["ro" + L] = v(s * 0.02, 0.15, 1);
      q["m" + L] = agarra(P, s, v(s * gr.x, gr.y, gr.z), v(-s * 0.1, -0.42, 0.9), pal);
      q["co" + L] = v(s * 0.75, -0.55, -0.35);
    }
    return { q, giro: 0, flex: 0, base: "asfalto", s: t * vel, bici: { a, ru: t * vel / RU }, casco: 1, giroY: 1.15 };
  } };
}
export function montaBici(P, cols) {
  const { hip, gr, M } = P.bici, g = new V.Group(), mt = (c, r = 0.4, m = 0) => new V.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), cu = mt(cols[0], 0.32), ne = mt("#17181d", 0.6), me = mt("#c9ccd2", 0.28, 0.9), go = mt("#1d1e22", 0.9), tu = (a, b, r, m, r22 = r, o = g) => {
    const d = b.clone().sub(a), c = new V.Mesh(new V.CylinderGeometry(r22, r, d.length(), 16), m);
    c.position.copy(a).addScaledVector(d, 0.5);
    c.quaternion.setFromUnitVectors(v(0, 1, 0), d.normalize());
    c.castShadow = true;
    o.add(c);
    return c;
  }, bo = (p, r, m, o = g) => {
    const c = new V.Mesh(new V.SphereGeometry(r, 16, 12), m);
    c.position.copy(p);
    c.castShadow = true;
    o.add(c);
  };
  const bb = v(0, YB, 0), sy = hip.y - (M ? 0.108 : 0.1), sz = hip.z - 0.02, e = v(0, sy - YB, sz).normalize(), st = v(0, YB, 0).addScaledVector(e, 0.47), cab = v(0, gr.y - 0.05, gr.z - 0.085), ab = v(0, cab.y - 0.15, cab.z + 0.05), ej = v(0, RU, ab.z + (ab.y - RU) * 0.34 + 0.045), tr = v(0, RU, -0.435);
  tu(bb, st, 0.019, cu);
  tu(st, v(0, sy - 0.03, sz), 0.0135, me);
  tu(st.clone().addScaledVector(e, -0.03), cab.clone().lerp(ab, 0.25), 0.018, cu);
  tu(bb, ab.clone().lerp(cab, 0.15), 0.024, cu);
  tu(ab, cab, 0.022, cu);
  bo(bb, 0.032, cu);
  bo(st, 0.0195, cu);
  for (const s of [1, -1]) {
    const x = s * 0.045;
    tu(v(s * 0.02, YB, -0.02), v(x, RU, tr.z), 0.011, cu, 9e-3);
    tu(st.clone().addScaledVector(e, -0.02).setX(s * 0.014), v(x, RU, tr.z), 9e-3, cu, 8e-3);
    tu(ab.clone().add(v(s * 0.03, -0.03, 0.01)), v(s * 0.05, RU, ej.z), 0.014, ne, 0.01);
  }
  tu(ab.clone().add(v(-0.036, -0.028, 8e-3)), ab.clone().add(v(0.036, -0.028, 8e-3)), 0.015, ne);
  const mc = v(0, gr.y + 0, gr.z);
  tu(cab, mc, 0.016, ne);
  tu(v(-gr.x - 0.055, gr.y, gr.z), v(gr.x + 0.055, gr.y, gr.z), 0.0115, ne);
  for (const s of [1, -1]) tu(v(s * (gr.x - 0.06), gr.y, gr.z), v(s * (gr.x + 0.06), gr.y, gr.z), 0.0165, go);
  {
    const k = new V.Shape();
    k.moveTo(0, 0.15);
    k.bezierCurveTo(0.03, 0.15, 0.022, 0.04, 0.035, -0.02);
    k.bezierCurveTo(0.05, -0.07, 0.082, -0.08, 0.078, -0.125);
    k.bezierCurveTo(0.07, -0.155, 0.02, -0.145, 0, -0.14);
    k.bezierCurveTo(-0.02, -0.145, -0.07, -0.155, -0.078, -0.125);
    k.bezierCurveTo(-0.082, -0.08, -0.05, -0.07, -0.035, -0.02);
    k.bezierCurveTo(-0.022, 0.04, -0.03, 0.15, 0, 0.15);
    const s = new V.Mesh(new V.ExtrudeGeometry(k, { depth: 0.018, bevelEnabled: true, bevelSize: 8e-3, bevelThickness: 0.012, bevelSegments: 4, curveSegments: 16 }).rotateX(PI / 2), ne);
    s.position.set(0, sy, sz + 0.02);
    s.castShadow = true;
    g.add(s);
  }
  const rue = (z) => {
    const r = new V.Group(), n = new V.Mesh(new V.TorusGeometry(RU - 0.022, 0.022, 12, 64).rotateY(PI / 2), go), l = new V.Mesh(new V.TorusGeometry(RU - 0.05, 0.011, 8, 64).rotateY(PI / 2), mt(cols[1], 0.35));
    n.castShadow = l.castShadow = true;
    r.add(n, l);
    tu(v(-0.045, 0, 0), v(0.045, 0, 0), 0.018, me, 0.018, r);
    for (let i = 0; i < 20; i++) {
      const a = i / 20 * 2 * PI, b = a + (i % 2 ? 0.35 : -0.35);
      tu(v((i % 4 < 2 ? 1 : -1) * 0.026, Math.cos(b) * 0.018, Math.sin(b) * 0.018), v(0, Math.cos(a) * (RU - 0.052), Math.sin(a) * (RU - 0.052)), 16e-4, me, 16e-4, r);
    }
    r.position.set(0, RU, z);
    g.add(r);
    return r;
  }, r1 = rue(ej.z), r2 = rue(tr.z);
  const pl = new V.Group(), xc = 0.062;
  pl.position.copy(bb);
  g.add(pl);
  {
    const t = new V.Mesh(new V.TorusGeometry(0.088, 6e-3, 6, 48).rotateY(PI / 2), me);
    t.position.x = -xc + 8e-3;
    pl.add(t);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * 2 * PI;
      tu(v(-xc + 8e-3, 0, 0), v(-xc + 8e-3, Math.cos(a) * 0.088, Math.sin(a) * 0.088), 6e-3, ne, 5e-3, pl);
    }
    tu(v(-xc, 0, 0), v(xc, 0, 0), 0.015, me, 0.015, pl);
  }
  const bi = [1, -1].map((s) => {
    tu(v(s * xc, 0, 0), v(s * (xc + 8e-3), -s * CR, 0), 0.0125, ne, 9e-3, pl);
    const p = new V.Mesh(new V.BoxGeometry(0.085, 0.016, 0.075), ne);
    p.castShadow = true;
    g.add(p);
    return { p, s };
  });
  {
    const s = new V.Mesh(new V.TorusGeometry(0.04, 8e-3, 6, 32).rotateY(PI / 2), me);
    s.position.set(-xc + 8e-3, RU, tr.z);
    g.add(s);
    const dy = RU - YB;
    for (const k of [1, -1]) tu(v(-xc + 8e-3, YB + k * 0.088, 0), v(-xc + 8e-3, RU + k * 0.042, tr.z), 35e-4, ne);
  }
  return { g, pon({ a, ru }) {
    r1.rotation.x = r2.rotation.x = ru;
    pl.rotation.x = a;
    for (const { p, s } of bi) {
      const A = a + (s > 0 ? 0 : PI);
      p.position.set(s * 0.118, YB - CR * Math.cos(A), -CR * Math.sin(A));
      p.rotation.x = 0.2 + 0.16 * Math.sin(A + 0.6);
    }
  } };
}
export function casco(P, cols) {
  const g = new V.Group(), b = new V.Box3(), p = P.r.children.find((o2) => o2.name === "pelo").geometry.attributes.position, c = P.R0.Head.p;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > c.y + 0.1) b.expandByPoint(v().fromBufferAttribute(p, i));
  const s = b.getSize(v()), m = b.getCenter(v()), k = document.createElement("canvas");
  k.width = 1024;
  k.height = 512;
  const x = k.getContext("2d");
  x.fillStyle = cols[0];
  x.fillRect(0, 0, 1024, 512);
  const R = v(s.x / 2 + 0.014, 0.155, s.z / 2 + 0.016), ge = new V.SphereGeometry(1, 72, 40, 0, 2 * PI, 0, PI * 0.52), q = ge.attributes.position, co = new Float32Array(q.count * 3), A = new V.Color(cols[0]), N = new V.Color("#15161a"), t = new V.Color();
  for (let i = 0; i < q.count; i++) {
    const X = q.getX(i), Y = q.getY(i), Z = q.getZ(i), su = Math.abs((X * 3.1 + 10.5) % 1 - 0.5), hu = ss(0.2, 0.12, su) * ss(0.99, 0.93, Math.abs(Z)) * ss(0.2, 0.34, Y) * ss(0.9, 0.8, Math.abs(X)) * (0.5 + 0.5 * Math.sign(Math.abs(Z + 0.05) - 0.07)), bo = ss(0.03, -0.02, Y + 0.06 * Math.cos(Z * 3));
    t.copy(A).lerp(N, Math.max(hu, bo));
    t.toArray(co, i * 3);
    const f = 1 - 0.045 * hu + 0.03 * (1 - hu) * ss(0.2, 0.5, Y);
    q.setXYZ(i, X * R.x * f, Y * R.y * f + (Z < -0.2 ? -0.02 * ss(-0.2, -0.9, Z) : 0), Z * R.z * f * (1 + (Z < 0 ? 0.07 * Y : 0)));
  }
  ge.setAttribute("color", new V.BufferAttribute(co, 3));
  ge.computeVertexNormals();
  const o = new V.Mesh(ge, new V.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.35, clearcoat: 0.6, side: V.DoubleSide }));
  o.castShadow = true;
  o.position.set(0, b.max.y - 0.098 - c.y, m.z - c.z);
  g.add(o);
  return g;
}
export const ciclo = (K, f) => {
  const n = K.length;
  f = mod(f, 1);
  let i = n - 1;
  while (i > 0 && K[i][0] > f) i--;
  const g = (k) => {
    const q = Math.floor(k / n), a2 = K[mod(k, n)];
    return [a2[0] + q, a2[1]];
  }, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2), h = c[0] - b[0], s = (f - b[0]) / h;
  return b[1].map((_, k) => {
    const m0 = (c[1][k] - a[1][k]) / (c[0] - a[0]) * h, m1 = (d[1][k] - b[1][k]) / (d[0] - b[0]) * h, s2 = s * s, s3 = s2 * s;
    return b[1][k] * (2 * s3 - 3 * s2 + 1) + m0 * (s3 - 2 * s2 + s) + c[1][k] * (3 * s2 - 2 * s3) + m1 * (s3 - s2);
  });
};
const KP = [[0, [0.1, 0.05, 0.82]], [0.12, [0.06, -0.1, 0.96]], [0.26, [0.12, -0.42, 0.74]], [0.4, [0.06, -0.72, 0.18]], [0.52, [0.16, -0.55, -0.5]], [0.61, [0.28, -0.1, -0.78]], [0.72, [0.5, 0.3, -0.5]], [0.86, [0.36, 0.38, 0.24]]], KD = [[0, [-0.05, -0.45, 0.9]], [0.12, [0, -0.15, 1]], [0.26, [0, -0.85, 0.5]], [0.4, [-0.1, -1, 0]], [0.52, [0, -0.75, -0.65]], [0.61, [0, -0.25, -0.95]], [0.72, [0.15, -0.75, -0.45]], [0.86, [0, -0.75, 0.55]]], KN = [[0, [0, -0.9, -0.45]], [0.12, [0, -1, -0.15]], [0.26, [0, -0.5, -0.85]], [0.4, [0, 0, -1]], [0.52, [0, 0.65, -0.75]], [0.61, [-0.8, 0.5, -0.3]], [0.72, [-0.75, 0.1, -0.6]], [0.86, [-0.15, -0.55, -0.75]]];
export function nadar(P) {
  const { M, R0, LU, LF, LT, LC } = P, T = 1.5, LB = (LU + LF) * 0.985, vel = 1.25;
  return { T, pose(t) {
    const f = t / T, w = 2 * PI * f, g = {}, ro = 0.62 * Math.sin(w + 0.35), re = ss(0.55, 0.68, mod(f + 0.5, 1)) * ss(0.98, 0.86, mod(f + 0.5, 1)), inc = 1.5;
    const gi = (k, p = inc) => rz(-ro * k).multiply(rx(p));
    g.pelvis = gi(0.5, 1.5);
    g.spine_01 = gi(0.65, 1.5);
    g.spine_02 = gi(0.85, 1.49);
    g.spine_03 = gi(1, 1.47);
    g.neck_01 = rz(-ro * 0.35 + re * 0.55).multiply(rx(1.32));
    g.Head = rz(re * 1.15).multiply(rx(1.2 - 0.06 * re));
    const ca = v(0, -0.065 + 0.012 * Math.sin(2 * w), 0);
    for (const [L, s, o] of [["_l", 1, 0], ["_r", -1, 0.5]]) {
      const u = mod(f + o, 1), el = ss(0.62, 0.8, u) * ss(1.1, 0.95, u) + ss(0.24, 0.06, u);
      g["clavicle" + L] = g.spine_03.clone().multiply(new V.Quaternion().setFromEuler(new V.Euler(0, 0, s * 0.45 * el)));
    }
    const h = (n, pa, p) => v().subVectors(R0[n].p, R0[pa].p).applyQuaternion(g[pa]).add(p), s1 = h("spine_01", "pelvis", ca), s2 = h("spine_02", "spine_01", s1), s3 = h("spine_03", "spine_02", s2), OZ = 0.12, q = { ca, pe: 0, to: 0, cb: 0, cv: [0, 0], ci: 0.1, pul: 0.05, G: g, res: re };
    const sal = [];
    for (const [L, s, o] of [["_l", 1, 0], ["_r", -1, 0.5]]) {
      const u = mod(f + o, 1), A = h("upperarm" + L, "clavicle" + L, h("clavicle" + L, "spine_03", s3)), p = ciclo(KP, u), d = ciclo(KD, u), n = ciclo(KN, u), l = v(s * p[0], p[1], p[2]);
      if (l.length() > 0.985) l.setLength(0.985);
      const W = A.clone().addScaledVector(l, LB);
      q["m" + L] = { p: W, q: mano(P, s, v(s * d[0], d[1], d[2]).normalize(), v(s * n[0], n[1], n[2])) };
      const k = ss(0.55, 0.7, u) * ss(1.02, 0.9, u);
      q["co" + L] = v(s * (0.9 - 0.55 * k), 0.55 + 0.5 * k, -0.15 * (1 - k) + 0.1 * k);
      const pa = 3 * w + (s > 0 ? 0 : PI), H = h("thigh" + L, "pelvis", ca), am = 0.105, ki = Math.sin(pa), le = (LT + LC) * 0.992, an = v(s * (0.06 + 0.012 * ki), H.y - 0.03 + am * ki, H.z - Math.sqrt(le * le - (am * ki) ** 2) * (1 - 6e-3 * (1 + Math.cos(pa + 0.5))));
      q["f" + L] = { an, q: rz(-ro * 0.3).multiply(rx(1.5 + 1 - 0.25 * Math.cos(pa))) };
      q["ro" + L] = v(s * 0.15, -1, 0);
      sal.push({ x: W.x, z: W.z + OZ + 0.1, t: mod(u - 0.97, 1) * T, f: 0.8 }, { x: an.x, z: an.z + OZ - 0.14, t: mod(pa / (2 * PI) - 0.22, 1) * T / 3, f: 0.75 });
      q["m" + L].p.z += OZ;
      an.z += OZ;
    }
    ca.z += OZ;
    return { q, giro: 0, flex: 0, base: "piscina", t, s: t * vel, sal, agua: 1, giroY: 1.15 };
  } };
}
export function mochila(P) {
  const { R0, M } = P, g = new V.Group(), c = R0.spine_03.p, te = new V.MeshStandardMaterial({ color: M ? "#1f6f78" : "#e2572b", roughness: 0.85 }), os = new V.MeshStandardMaterial({ color: "#23252b", roughness: 0.85 }), cr = new V.MeshStandardMaterial({ color: "#f0b41c", roughness: 0.8 }), pts = [];
  P.r.children.filter((o) => ["top", "cuerpo"].includes(o.name)).forEach((o) => {
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = v().fromBufferAttribute(p, i);
      if (Math.abs(a.x) < 0.24 && a.y > 1.02 && a.y < 1.56) pts.push(a);
    }
  });
  const caja = (w, h, d, r, m, x, y, z) => {
    const s = new V.Shape(), a = w / 2 - r, b = h / 2 - r;
    s.absarc(a, b, r, 0, PI / 2);
    s.absarc(-a, b, r, PI / 2, PI);
    s.absarc(-a, -b, r, PI, 1.5 * PI);
    s.absarc(a, -b, r, 1.5 * PI, 2 * PI);
    const be = Math.min(r * 0.8, d * 0.45), o = new V.Mesh(new V.ExtrudeGeometry(s, { depth: d - 2 * be, bevelEnabled: true, bevelSize: be * 0.6, bevelThickness: be, bevelSegments: 6, curveSegments: 10 }), m);
    o.position.set(x - c.x, y - c.y, z - c.z - (d / 2 - be));
    o.castShadow = o.receiveShadow = true;
    g.add(o);
  };
  const zb = (x, y) => {
    let m = 0;
    for (const a of pts) if (Math.abs(a.x - x) < 0.03 && Math.abs(a.y - y) < 0.03) m = Math.min(m, a.z);
    return m;
  }, zf = (x, y) => {
    let m = -1;
    for (const a of pts) if (Math.abs(a.x - x) < 0.022 && Math.abs(a.y - y) < 0.022) m = Math.max(m, a.z);
    return m;
  }, ya = (x, z) => {
    let m = 0;
    for (const a of pts) if (Math.abs(a.x - x) < 0.022 && Math.abs(a.z - z) < 0.022) m = Math.max(m, a.y);
    return m;
  };
  const Z = Math.min(zb(0, 1.32), zb(0.08, 1.34), zb(0, 1.2)), yc = M ? 1.25 : 1.23, hh = M ? 0.46 : 0.42, ww = M ? 0.3 : 0.26, dd = 0.17;
  caja(ww, hh, dd, 0.06, te, 0, yc, Z - dd / 2 - 4e-3);
  caja(ww * 0.94, 0.11, dd * 1.06, 0.045, os, 0, yc + hh / 2 - 0.01, Z - dd / 2 - 2e-3);
  caja(ww * 0.72, hh * 0.42, 0.06, 0.04, os, 0, yc - 0.07, Z - dd - 0.02);
  const es = new V.Mesh(new V.CapsuleGeometry(0.055, ww * 0.95, 6, 16).rotateZ(PI / 2), cr);
  es.position.set(0, yc - hh / 2 - 0.035 - c.y, Z - 0.085 - c.z);
  es.castShadow = true;
  g.add(es);
  for (const s of [1, -1]) {
    const x = M ? 0.105 : 0.082, q = [], e = 6e-3;
    q.push(v(x * 0.8, yc + hh / 2 - 0.05, Z - 0.02));
    for (const z of [Z + 0.03, -0.06, -0.02, 0.02]) {
      const y = ya(x, z);
      if (y > 1.2) q.push(v(x, y + e, z));
    }
    for (const y of [1.4, 1.35, 1.3, 1.25, 1.2]) {
      const X = x + 0.02 * ss(1.35, 1.2, y), z = zf(X, y);
      if (z > -0.5) q.push(v(X, y, z + e));
    }
    q.push(v(x + 0.07, 1.15, (zf(x, 1.18) + Z) * 0.5 + 0.02), v(x + 0.03, 1.11, Z - 0.01));
    const cu = new V.CatmullRomCurve3(q.map((a) => v(a.x * s, a.y, a.z).sub(c)), false, "centripetal"), n = 60, an = 0.019, P2 = [], I = [];
    for (let i = 0; i <= n; i++) {
      const p = cu.getPoint(i / n), t = cu.getTangent(i / n), no = p.clone().add(c).sub(v(s * x * 0.6, 1.28, -0.03));
      no.addScaledVector(t, -no.dot(t)).normalize();
      const b = v().crossVectors(t, no).normalize();
      for (const [a, h] of [[-1, 0], [-1, 8e-3], [1, 8e-3], [1, 0]]) P2.push(...p.clone().addScaledVector(b, a * an).addScaledVector(no, h).toArray());
      if (i < n) for (let k = 0; k < 4; k++) {
        const a = i * 4 + k, d = i * 4 + (k + 1) % 4;
        I.push(a, a + 4, d, d, a + 4, d + 4);
      }
    }
    const ge = new V.BufferGeometry();
    ge.setAttribute("position", new V.Float32BufferAttribute(P2, 3));
    ge.setIndex(I);
    ge.computeVertexNormals();
    const o = new V.Mesh(ge, new V.MeshStandardMaterial({ color: "#23252b", roughness: 0.85, side: V.DoubleSide }));
    o.castShadow = true;
    g.add(o);
  }
  return g;
}
export function bastones() {
  const g = new V.Group(), me = new V.MeshStandardMaterial({ color: "#d9dce1", roughness: 0.3, metalness: 0.7 }), pu = new V.MeshStandardMaterial({ color: "#1b1c21", roughness: 0.85 }), ro = new V.MeshStandardMaterial({ color: "#d8321f", roughness: 0.5 }), b = {};
  for (const L of ["_l", "_r"]) {
    const o = new V.Group(), c = (r1, r2, y0, y1, m) => {
      const k = new V.Mesh(new V.CylinderGeometry(r2, r1, y1 - y0, 12), m);
      k.position.y = (y0 + y1) / 2;
      k.castShadow = true;
      o.add(k);
    };
    c(4e-3, 55e-4, 0, 0.5, me);
    c(75e-4, 75e-4, 0.48, 0.86, ro);
    c(85e-4, 85e-4, 0.84, 1.06, me);
    c(0.013, 0.0155, 1.06, 1.19, pu);
    c(0.03, 0.012, 0.06, 0.075, pu);
    b[L] = o;
    g.add(o);
  }
  return { g, pon(B) {
    for (const L in b) {
      b[L].position.copy(B[L].ti);
      b[L].quaternion.setFromUnitVectors(v(0, 1, 0), B[L].e);
      b[L].scale.y = 1;
    }
  } };
}

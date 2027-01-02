/* Esqueleto de los atletas: coloca cada hueso a partir de una postura (cadera, torso, manos y pies) y cose la ropa. */
import * as V from "three";
const v = (x = 0, y = 0, z = 0) => new V.Vector3(x, y, z), Q = () => new V.Quaternion(), cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const RU = `float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
const tex = (u, srgb) => {
  const t = u;
  t.flipY = false;
  t.wrapS = t.wrapT = V.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = V.SRGBColorSpace;
  return t;
};
function tela(color, { r = 0.85, am = 6e-3, f = 14, sh = 0.5 } = {}) {
  const m = new V.MeshPhysicalMaterial({ color, roughness: r, sheen: sh, sheenRoughness: 0.55, sheenColor: new V.Color(color).lerp(new V.Color("#fff"), 0.45), side: V.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vB;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvB=position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vB;${RU}
float al(vec3 q){return vn(q*vec3(${f.toFixed(1)},${(f * 0.55).toFixed(1)},${f.toFixed(1)}))*${am.toFixed(4)}+vn(q*${(f * 2.6).toFixed(1)})*${(am * 0.25).toFixed(5)};}`).replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
{float e=.002,h=al(vB);vec3 g=vec3(al(vB+vec3(e,0,0))-h,al(vB+vec3(0,e,0))-h,al(vB+vec3(0,0,e))-h)/e;vec3 gv=(viewMatrix*vec4(g,0.)).xyz;normal=normalize(normal-(gv-dot(gv,normal)*normal)*${m.side === V.DoubleSide ? "faceDirection" : "1."});}`);
  };
  m.customProgramCacheKey = () => "t" + am + f;
  return m;
}
export const ROPA = { Male: { top: ["#f3efe6"], corto: ["#d8321f"], cinta: ["#a72414"], rodillera: ["#17181d", { am: 3e-3 }], calcetin: ["#f3efe6", { f: 30, am: 2e-3 }], muneq: ["#17181d", { f: 40, am: 2e-3 }], zapa: ["#17181d", { f: 60, am: 1e-3 }], suela: ["#f3efe6", { f: 90, am: 8e-4 }], cordon: ["#f3efe6", { am: 4e-4 }], banda: ["#d8321f", { am: 4e-4 }] }, Female: { top: ["#1f4fe0", { am: 2e-3 }], cinta: ["#f3c316", { am: 2e-3 }], corto: ["#17181d", { am: 2e-3 }], cinta2: ["#1f4fe0", { am: 2e-3 }], rodillera: ["#f3c316", { am: 3e-3 }], calcetin: ["#f3efe6", { f: 30, am: 2e-3 }], vuelta: ["#1f4fe0", { f: 30, am: 2e-3 }], muneq: ["#f3efe6", { f: 40, am: 2e-3 }], zapa: ["#f3efe6", { f: 60, am: 1e-3 }], suela: ["#1f4fe0", { f: 90, am: 8e-4 }], cordon: ["#17181d", { am: 4e-4 }], banda: ["#f3c316", { am: 4e-4 }] } };
export function atleta(D, T) {
  const bin = D.bin, M = D.s === "Male", r = new V.Group(), bo = D.huesos.map((h) => {
    const b = new V.Bone();
    b.name = h.n;
    b.position.set(...h.t);
    b.quaternion.set(...h.q);
    r.add(b);
    return b;
  });
  const H = {}, R0 = {};
  D.huesos.forEach((h, i) => {
    H[h.n] = bo[i];
    R0[h.n] = { p: v(...h.t), q: new V.Quaternion(...h.q), pa: h.p >= 0 ? D.huesos[h.p].n : null };
  });
  r.updateMatrixWorld(true);
  const sk = new V.Skeleton(bo), pr = M ? "m" : "f", ha = M ? "h1" : "h2";
  const skin = new V.MeshPhysicalMaterial({ map: tex(T[pr + "c"], 1), normalMap: tex(T[pr + "n"]), roughnessMap: tex(T[pr + "r"]), roughness: 1, sheen: 0.35, sheenRoughness: 0.45, sheenColor: new V.Color("#ff8f6a") });
  skin.normalScale.set(0.9, 0.9);
  const pelo = new V.MeshStandardMaterial({ map: tex(T[ha + "c"], 1), normalMap: tex(T[ha + "n"]), roughness: 0.62, side: V.DoubleSide, color: M ? "#b9a596" : "#ffffff" }), ojo = new V.MeshPhysicalMaterial({ map: tex(T.oj, 1), roughness: 0.15, clearcoat: 1 });
  for (const k in D.g) {
    const g = D.g[k], G = new V.BufferGeometry(), n = g.n, a = new Int16Array(bin, ...g.pos), p = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) p[i] = a[i] / 16e3;
    G.setAttribute("position", new V.BufferAttribute(p, 3));
    G.setAttribute("normal", new V.BufferAttribute(new Int8Array(bin, ...g.nor), 3, true));
    if (g.uv) G.setAttribute("uv", new V.BufferAttribute(new Uint16Array(bin, ...g.uv), 2, true));
    G.setAttribute("skinIndex", new V.BufferAttribute(new Uint8Array(bin, ...g.si), 4));
    G.setAttribute("skinWeight", new V.BufferAttribute(new Uint8Array(bin, ...g.sw), 4, true));
    G.setIndex(new V.BufferAttribute(new (g.g ? Uint32Array : Uint16Array)(bin, ...g.idx), 1));
    const R = ROPA[D.s][k], m = k === "cuerpo" ? skin : k === "ojos" ? ojo : ["cejas", "pest", "pelo"].includes(k) ? pelo : tela(R[0], R[1]), s = new V.SkinnedMesh(G, m);
    s.name = k;
    s.bind(sk, new V.Matrix4());
    s.frustumCulled = false;
    s.castShadow = !["ojos", "pest", "cejas"].includes(k);
    s.receiveShadow = true;
    r.add(s);
    if (g.idx2) {
      const G2 = new V.BufferGeometry();
      for (const a2 in G.attributes) G2.setAttribute(a2, G.attributes[a2]);
      G2.setIndex(new V.BufferAttribute(new Uint16Array(bin, ...g.idx2), 1));
      const d = new V.SkinnedMesh(G2, m);
      d.name = "descalzo";
      d.bind(sk, new V.Matrix4());
      d.frustumCulled = false;
      d.castShadow = d.receiveShadow = true;
      d.visible = false;
      r.add(d);
    }
  }
  const marco = (y, f) => {
    const a = y.clone().normalize(), z = f.clone().addScaledVector(a, -f.dot(a)).normalize();
    return Q().setFromRotationMatrix(new V.Matrix4().makeBasis(v().crossVectors(a, z), a, z));
  }, pon = (n, p, dq) => {
    H[n].position.copy(p);
    H[n].quaternion.copy(dq).multiply(R0[n].q);
  }, hijo = (n, pa, dq) => v().copy(R0[n].p).sub(R0[pa].p).applyQuaternion(dq).add(H[pa].position);
  const len = (a, b) => R0[a].p.distanceTo(R0[b].p), LT = len("thigh_l", "calf_l"), LC = len("calf_l", "foot_l"), LU = len("upperarm_l", "lowerarm_l"), LF = len("lowerarm_l", "hand_l");
  const ik = (a, t, l1, l2, po) => {
    const d = t.clone().sub(a);
    let D0 = d.length();
    d.normalize();
    D0 = Math.min(D0, (l1 + l2) * 0.9995);
    const x = (l1 * l1 - l2 * l2 + D0 * D0) / (2 * D0), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = po.clone().addScaledVector(d, -po.dot(d)).normalize();
    return { j: a.clone().addScaledVector(d, x).addScaledVector(p, h), e: a.clone().addScaledVector(d, D0), p };
  };
  const dedos = ["index", "middle", "ring", "pinky"], X = v(1, 0, 0);
  const AG = /* @__PURE__ */ new Set(["rodillera", "calcetin", "vuelta", "muneq", "zapa", "suela", "cordon", "banda", "cuerpo"]);
  let mojado = false;
  const P = {
    agua(a) {
      a = !!a;
      if (a === mojado) return;
      mojado = a;
      for (const o of r.children) if (o.isSkinnedMesh) {
        if (AG.has(o.name)) o.visible = !a;
        if (o.name === "descalzo") o.visible = a;
      }
    },
    D,
    r,
    H,
    R0,
    M,
    LT,
    LC,
    LU,
    LF,
    ank: R0.foot_l.p.y,
    piez: R0.foot_l.p.z,
    ballz: R0.ball_l.p.z,
    hipx: R0.thigh_l.p.x,
    // q: cadera (punto), pe/ab/to/cu/ca inclinaciones, giros, manos y pies
    pon(q) {
      const G = q.G || {}, rx = (a, y = 0, z = 0) => Q().setFromEuler(new V.Euler(a, y, z, "YXZ")), g = q.gi || 0, l = q.la || 0;
      const dP = G.pelvis || rx(q.pe, q.gp || 0, l), d1 = G.spine_01 || rx(q.pe * 0.66 + q.to * 0.34 + (q.lo || 0) * 0.5, g * 0.3, l * 0.6), d2 = G.spine_02 || rx(q.pe * 0.3 + q.to * 0.7 + (q.lo || 0), g * 0.6, l * 0.3), d3 = G.spine_03 || rx(q.to, g, 0);
      pon("pelvis", q.ca, dP);
      pon("root", v(), Q());
      pon("spine_01", hijo("spine_01", "pelvis", dP), d1);
      pon("spine_02", hijo("spine_02", "spine_01", d1), d2);
      pon("spine_03", hijo("spine_03", "spine_02", d2), d3);
      const rs = q.res || 0;
      H.spine_03.scale.set(1 + rs * 0.022, 1 + rs * 6e-3, 1 + rs * 0.05);
      H.spine_02.scale.set(1 + rs * 0.016, 1, 1 + rs * 0.035);
      const dN = G.neck_01 || rx(q.to * 0.55 + q.cb * 0.45, g * 0.4 + (q.gc || 0) * 0.4, (q.lc || 0) * 0.4), dH = G.Head || rx(q.cb, g * 0.2 + (q.gc || 0), q.lc || 0);
      pon("neck_01", hijo("neck_01", "spine_03", d3), dN);
      pon("Head", hijo("Head", "neck_01", dN), dH);
      for (const [L, s] of [["_l", 1], ["_r", -1]]) {
        const cv = q["cv" + L] || q.cv || [0, 0], dC = G["clavicle" + L] || d3.clone().multiply(rx(0, -s * cv[0], s * cv[1]));
        pon("clavicle" + L, hijo("clavicle" + L, "spine_03", d3), dC);
        const A = hijo("upperarm" + L, "clavicle" + L, dC), m = q["m" + L], po = q["co" + L] || v(q.co.x * s, q.co.y, q.co.z), b = ik(A, m.p, LU, LF, po), uA = b.j.clone().sub(A).normalize(), uF = b.e.clone().sub(b.j).normalize();
        const reA = marco(v(s, 0, 0), v(0, 0, -1)), eje = b.p, dA = marco(uA, eje).multiply(reA.clone().invert()), hA = m.q, fa = marco(uF, eje).multiply(reA.clone().invert());
        const ej = v(s, 0, 0), giro = (de, a) => {
          const e = de.clone().invert().multiply(a);
          let w = 2 * Math.atan2(e.x * s, e.w);
          if (w > Math.PI) w -= 2 * Math.PI;
          if (w < -Math.PI) w += 2 * Math.PI;
          return w;
        }, tw = (d, w) => d.clone().multiply(Q().setFromAxisAngle(ej, w)), gu = giro(dC, dA), gf = giro(fa, hA);
        P["giro" + L] = [gu, gf];
        pon("upperarm" + L, A, tw(dA, -gu * 0.66));
        pon("upperarm_g1" + L, A, tw(dA, -gu * 0.33));
        pon("upperarm_g2" + L, A, dA);
        pon("lowerarm" + L, b.j, fa);
        {
          const q2 = dA.clone().slerp(fa, 0.5), n = uA.clone().sub(uF), l2 = n.length();
          pon("codo" + L, b.j.clone().addScaledVector(n.normalize(), 7e-3 * Math.min(1, l2)), q2);
        }
        pon("lowerarm_g1" + L, b.j, tw(fa, gf * 0.45));
        pon("lowerarm_g2" + L, b.j, tw(fa, gf * 0.9));
        pon("hand" + L, b.e, hA);
        const ci = q.ci ?? 0.25;
        for (const f2 of dedos) for (let i = 1; i <= 4; i++) {
          const n = i < 4 ? f2 + "_0" + i + L : f2 + "_04_leaf" + L, pa = i === 1 ? "hand" + L : f2 + "_0" + (i - 1) + L, dp = H[pa].quaternion.clone().multiply(R0[pa].q.clone().invert());
          if (!H[n]) continue;
          const am = i === 4 ? 0 : [0, 1.25, 1.5, 0.95][i] * ci;
          pon(n, hijo(n, pa, dp), dp.clone().multiply(Q().setFromAxisAngle(v(0, 0, -s), am)));
        }
        for (let i = 1; i <= 4; i++) {
          const n = i < 4 ? "thumb_0" + i + L : "thumb_04_leaf" + L, pa = i === 1 ? "hand" + L : "thumb_0" + (i - 1) + L, dp = H[pa].quaternion.clone().multiply(R0[pa].q.clone().invert()), e = i === 1 ? Q().setFromAxisAngle(v(1, 0, 0), 0.95 * (q.pul ?? ci)) : Q().setFromAxisAngle(v(0.55, 0, s).normalize(), i === 4 ? 0 : [0, 0, 0.55, 0.75][i] * ci);
          pon(n, hijo(n, pa, dp), dp.clone().multiply(e));
        }
        const f = q["f" + L] || q.f, fq = f.q || rx(f.t || 0, s * (f.g || 0), 0), ba = v(s * f.x, (f.y || 0) + R0.ball_l.p.y, f.z + (R0.ball_l.p.z - R0.foot_l.p.z)), tb = v(0, R0.foot_l.p.y - R0.ball_l.p.y, R0.foot_l.p.z - R0.ball_l.p.z).applyQuaternion(fq), an = f.an ? f.an.clone() : ba.clone().add(tb), A2 = hijo("thigh" + L, "pelvis", dP), po2 = q["ro" + L] || v(s * Math.sin(f.ro ?? f.g), 0, Math.cos(f.ro ?? f.g)), k = ik(A2, an, LT, LC, po2), reL = marco(v(0, -1, 0), v(0, 0, 1)).invert(), uT = k.j.clone().sub(A2), uC = k.e.clone().sub(k.j);
        pon("thigh" + L, A2, marco(uT, k.p).multiply(reL));
        pon("calf" + L, k.j, marco(uC, k.p).multiply(reL));
        pon("foot" + L, k.e, fq);
        const fb = f.qb || f.q || rx(0, s * (f.g || 0), 0);
        pon("ball" + L, hijo("ball" + L, "foot" + L, fq), fb);
        pon("ball_leaf" + L, hijo("ball_leaf" + L, "ball" + L, fb), fb);
        P["rod" + L] = k;
      }
      r.updateMatrixWorld(true);
    },
    marco,
    v
  };
  return P;
}

/* Monta a un atleta con todos sus movimientos y el material que pide cada uno. */
import * as V from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { atleta } from "./esqueleto.js";
import { sentadilla } from "./sentadilla.js";
import { muerto } from "./muerto.js";
import { dominadas, flexiones, portico } from "./libre.js";
import { comba, jacks, abdominales, cuerda } from "./cardio.js";
import { clips } from "./clips.js";
import { andar, correr, trail, senderismo, sierra, bici, nadar, montaBici, casco, mochila, bastones, PEND, PENDT } from "./aire.js";
import { remo, maquina, raqueta, raquetaO, futbol, balonO, esqui, esquisO, yoga, boxeo, guantes, baile, celebra, neutra, relojO, LOSAS, PENDN } from "./mas.js";
import { camino, piscina, HONDO, LARGO } from "./suelo.js";
import { barraO } from "./barra.js";
/** El navegador dibuja por software, sin tarjeta grafica. */
function esLento() {
  const gl = document.createElement("canvas").getContext("webgl2"), info = gl && gl.getExtension("WEBGL_debug_renderer_info");
  const lento = !gl || /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)));
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
  return lento;
}
export function motor(c) {
  const lento = esLento(), re = new V.WebGLRenderer({ canvas: c, antialias: !lento, alpha: true, powerPreference: "high-performance" });
  re.shadowMap.enabled = !lento;
  re.shadowMap.type = V.PCFSoftShadowMap;
  re.toneMapping = V.NeutralToneMapping;
  re.toneMappingExposure = 0.92;
  const env = lento ? null : new V.PMREMGenerator(re).fromScene(new RoomEnvironment(), 0.04).texture;
  return { re, env, lento };
}
export function monta(D, TX, cols) {
  const P = atleta(D, TX), EJ = { sentadilla: sentadilla(P), muerto: muerto(P), dominadas: dominadas(P), flexiones: flexiones(P), comba: comba(P), jacks: jacks(P), abdominales: abdominales(P), ...clips(P), andar: andar(P), correr: correr(P), trail: trail(P), senderismo: senderismo(P), sierra: sierra(P), bici: bici(P), nadar: nadar(P), remo: remo(P), raqueta: raqueta(P), futbol: futbol(P), esqui: esqui(P), yoga: yoga(P), boxeo: boxeo(P), baile: baile(P), celebra: celebra(P), otros: neutra(P) }, g = new V.Group(), ba = barraO(cols);
  const po = portico(), cu = cuerda("#ffffff");
  g.add(P.r, ba, po, cu.g);
  const X = {}, de = { bici: () => montaBici(P, cols || ["#d8262c", "#f3efe6"]), casco: () => ({ g: casco(P, cols || ["#d8262c"]) }), mochila: () => ({ g: mochila(P) }), bastones, piscina, paseo: () => camino("paseo"), pista: () => camino("pista"), monte: () => camino("monte", PEND), montet: () => camino("monte", PENDT), asfalto: () => camino("asfalto"), nieve: () => camino("nieve", PENDN), remo: () => maquina(P, (cols || ["#d8262c"])[0]), raqueta: () => raquetaO(P, (cols || ["#d8262c"])[0]), balon: balonO, esquis: () => esquisO(P, (cols || ["#d8262c"])[0]), guantes: () => guantes(P, (cols || ["#d8262c"])[0]), reloj: () => relojO(P), ...LOSAS }, pi = (k, si) => {
    if (si && !X[k]) {
      X[k] = de[k]();
      g.add(X[k].g);
    }
    if (X[k]) X[k].g.visible = !!si;
    return si ? X[k] : null;
  }, dq = new V.Quaternion(), pega = (o, n) => {
    o.position.copy(P.H[n].position);
    o.quaternion.copy(P.H[n].quaternion).multiply(dq.copy(P.R0[n].q).invert());
  };
  const ps = ba.children.map((o) => [o, o.position.y]);
  return { P, EJ, g, pon(t, ej = "sentadilla") {
    const f = EJ[ej].pose(t);
    P.pon(f.q);
    ba.visible = !!f.barra;
    po.visible = !!f.portico;
    cu.g.visible = !!f.soga;
    if (f.soga) cu.pon(f.soga);
    g.rotation.y = f.giroY || 0;
    P.agua(f.agua);
    for (const k of ["paseo", "pista", "monte", "montet", "asfalto", "nieve", ...Object.keys(LOSAS)]) pi(k, f.base === k)?.pon(f.s);
    for (const k of ["remo", "raqueta", "balon", "esquis"]) pi(k, f[k])?.pon(f[k]);
    {
      const q = pi("guantes", f.guantes);
      if (q) for (const L of ["_l", "_r"]) pega(q.o[L], "hand" + L);
      const w = pi("reloj", f.reloj);
      if (w) pega(w.g, "hand_l");
    }
    pi("piscina", f.base === "piscina")?.pon(f.t, f.s, f.sal);
    pi("bici", f.bici)?.pon(f.bici);
    pi("bastones", f.bastones)?.pon(f.bastones);
    {
      const c = pi("casco", f.casco);
      if (c) pega(c.g, "Head");
      const m = pi("mochila", f.mochila);
      if (m) pega(m.g, "spine_03");
    }
    g.position.y = f.base === "piscina" ? HONDO : f.base === "monte" ? LARGO / 2 * Math.tan(PEND) : f.base === "montet" ? LARGO / 2 * Math.tan(PENDT) : f.base === "nieve" ? LARGO / 2 * Math.tan(-PENDN) : 0;
    if (f.barra) ba.position.copy(f.barra);
    ba.rotation.z = f.giro;
    for (const [o, y] of ps) {
      const x = Math.abs(o.position.x);
      o.position.y = y + f.flex * Math.max(0, x - 0.5) * 2.2;
    }
    return f;
  } };
}

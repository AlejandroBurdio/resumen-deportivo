/* Barra olímpica con sus discos. */
import * as V from "three";
const PI = Math.PI;
const mB = new V.MeshStandardMaterial({ color: "#d9dce2", metalness: 0.95, roughness: 0.28 }), mR = new V.MeshStandardMaterial({ color: "#17181c", roughness: 0.62 }), mA = new V.MeshStandardMaterial({ color: "#33353c", metalness: 0.6, roughness: 0.45 });
function disco(col, R = 0.225, g = 0.06) {
  const G = new V.Group(), pts = [[0.026, -0.35], [0.07, -0.35], [0.085, -0.28], [0.1, -0.28], [0.115, -0.5], [R * 0.93, -0.5], [R * 0.985, -0.42], [R, -0.3], [R, 0.3], [R * 0.985, 0.42], [R * 0.93, 0.5], [0.115, 0.5], [0.1, 0.28], [0.085, 0.28], [0.07, 0.35], [0.026, 0.35], [0.026, -0.35]].map(([x, y]) => new V.Vector2(x, y * g));
  const m = new V.Mesh(new V.LatheGeometry(pts, 56), new V.MeshStandardMaterial({ color: col, roughness: 0.6 }));
  m.rotation.z = PI / 2;
  m.castShadow = m.receiveShadow = true;
  G.add(m);
  const a = new V.Mesh(new V.CylinderGeometry(0.062, 0.062, g * 0.8, 32), mB);
  a.rotation.z = PI / 2;
  G.add(a);
  return G;
}
export { disco };
export function barraO(cols = ["#d8262c", "#1d4fd0"]) {
  const g = new V.Group(), cy = (r, l, x, m) => {
    const o = new V.Mesh(new V.CylinderGeometry(r, r, l, 20), m);
    o.rotation.z = PI / 2;
    o.position.x = x;
    o.castShadow = true;
    g.add(o);
    return o;
  };
  cy(0.0155, 1.36, 0, mB);
  const gi = new V.Group();
  g.add(gi);
  for (const s of [1, -1]) {
    cy(0.033, 0.03, s * 0.685, mB);
    cy(0.0255, 0.42, s * 0.9, mB);
    let x = 0.735;
    for (const c of cols) {
      const d = disco(c);
      d.position.x = s * x;
      g.add(d);
      x += 0.064;
    }
    cy(0.045, 0.05, s * (x - 5e-3), mA);
  }
  return g;
}

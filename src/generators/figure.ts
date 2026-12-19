import type { BuildContext } from '../types.ts';
import type { Mesh, Material, BufferGeometry } from 'three';
export type V = [number, number, number];
// Author in local design units. Bake width before height normalization so rotations keep their anchors.
export function figure({ T, mesh }: BuildContext<unknown>, width: number, height: number) {
  const parts: Mesh[] = [];
  function add(name: string, m: Material, g: BufferGeometry, [x, y, z]: V, roll = 0, pitch = 0) {
    g.rotateX(pitch).rotateZ(roll).scale(width, 1, 1);
    const o = mesh(name, g, m, x * width, y, z);
    parts.push(o);
    return o;
  }
  function oval(name: string, m: Material, p: V, [a, b, c]: V, roll = 0, pitch = 0) {
    return add(name, m, new T.SphereGeometry(1, 16, 12).scale(a, b, c), p, roll, pitch);
  }
  function taper(
    name: string,
    m: Material,
    p: V,
    top: number,
    bottom: number,
    h: number,
    depth = 1,
    roll = 0,
  ) {
    return add(name, m, new T.CylinderGeometry(top, bottom, h, 20).scale(1, 1, depth), p, roll);
  }
  function line(name: string, m: Material, r: number, ...points: V[]) {
    const v = points.map((p) => new T.Vector3(...p)),
      center = v[Math.floor(v.length / 2)].clone();
    const path = new T.CatmullRomCurve3(v.map((t) => t.sub(center)));
    return add(
      name,
      m,
      new T.TubeGeometry(path, Math.max(8, v.length * 3), r, 8, false),
      center.toArray(),
    );
  }
  function finish() {
    const box = new T.Box3();
    for (const o of parts) box.expandByObject(o, true);
    const k = height / (box.max.y - box.min.y);
    for (const o of parts) {
      o.position.multiplyScalar(k);
      o.geometry.scale(k, k, k);
    }
  }
  return { add, oval, taper, line, finish };
}

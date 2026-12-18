// Signed-volume correction from the Z-up authoring pipeline; input here is Y-up.
import type { Vector3 } from 'three';
import type * as ThreeModule from 'three';
type Three = typeof ThreeModule;
export function closed(T: Three, pts: Vector3[], idx: number[]) {
  const base = pts[0],
    a = new T.Vector3(),
    b = a.clone(),
    c = a.clone();
  let vol = 0;
  for (let i = 0; i < idx.length; i += 3)
    vol += a
      .subVectors(pts[idx[i]], base)
      .dot(b.subVectors(pts[idx[i + 1]], base).cross(c.subVectors(pts[idx[i + 2]], base)));
  if (!Number.isFinite(vol) || Math.abs(vol) < 1e-12) throw Error('无效封闭曲面');
  if (vol < 0)
    for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  const g = new T.BufferGeometry().setFromPoints(pts);
  g.setIndex(idx);
  g.setAttribute(
    'uv',
    new T.Float32BufferAttribute(
      pts.flatMap((p) => [p.x, p.y]),
      2,
    ),
  );
  g.computeVertexNormals();
  return g;
}
export function curvedPanel(
  T: Three,
  outline: number[][],
  holes: number[][][],
  depth: number,
  bend: number,
) {
  const path = (arr: number[][]) => arr.map(([x, y]) => new T.Vector2(x, y));
  const s = new T.Shape(path(outline));
  s.holes = holes.map((h) => new T.Path(path(h)));
  const ex = new T.ExtrudeGeometry(s, { depth, bevelEnabled: false }),
    pts: Vector3[] = [],
    idx: number[] = [],
    groups: [number, number, number][] = [],
    memo = new Map<string, number>();
  function v(p: Vector3) {
    const k = p
      .toArray()
      .map((x) => x.toFixed(7))
      .join(',');
    if (!memo.has(k)) memo.set(k, pts.push(new T.Vector3(p.x, p.y, p.z - bend * p.x * p.x)) - 1);
    return memo.get(k)!;
  }
  function tri(a: Vector3, b: Vector3, c: Vector3, n: number) {
    if (!n) {
      idx.push(v(a), v(b), v(c));
      return;
    }
    const ab = a.clone().lerp(b, 0.5),
      bc = b.clone().lerp(c, 0.5),
      ca = c.clone().lerp(a, 0.5);
    tri(a, ab, ca, n - 1);
    tri(ab, b, bc, n - 1);
    tri(ca, bc, c, n - 1);
    tri(ab, bc, ca, n - 1);
  }
  for (const group of ex.groups) {
    memo.clear();
    const start = idx.length;
    for (let i = group.start; i < group.start + group.count; i += 3) {
      const point = (j: number) =>
        new T.Vector3().fromBufferAttribute(ex.attributes.position, i + j);
      tri(point(0), point(1), point(2), 2);
    }
    groups.push([start, idx.length - start, group.materialIndex ?? 0]);
  }
  ex.dispose();
  const g = closed(T, pts, idx);
  for (const [start, count, m] of groups) {
    g.addGroup(start, count, m);
    if (!m)
      for (let i = start; i < start + count; i++) {
        const j = idx[i],
          p = pts[j],
          sign = p.z + bend * p.x * p.x > depth / 2 ? 1 : -1;
        const n = new T.Vector3(2 * bend * p.x, 0, 1).normalize().multiplyScalar(sign);
        g.attributes.normal.setXYZ(j, n.x, n.y, n.z);
      }
  }
  return g;
}

/**
 * primitives.js - 以米为单位 UV 的基础几何体与小工具
 * 提取自原型共享段 $e / Wi / ot / Fn / Dc / Lc / Qi（位于 render 命名空间之前，被 props/level/fx/weapon/enemies 共用）
 *
 * 所有函数由 createPrimitives(THREE) 以闭包绑定 THREE，签名与原型逐一对应：
 *   boxGeometry(w, h, d, anchor)                       $e：BoxGeometry，UV 按面投影为世界坐标
 *   roundedBoxGeometry(w, h, d, radius, anchor)        Wi：3x3x3 分段 BoxGeometry 顶点吸到圆角
 *   cylinderGeometry(rTop, rBot, h, seg, open, anchor) ot：侧面 UV 按周长展开，端面按 xz
 *   tubeGeometry(points, radius, radialSeg, closed, tension)  Fn：catmullrom 管道，UV 按弧长/周长
 *   applyTransform(geo, { p, r, s })                   Dc：平移/欧拉旋转/缩放一次性施加
 *   setVertexColors(geo, rgbOrFn)                      Lc：写入 color 属性
 *   makeMesh(geo, mat, { cast, recv })                 Qi：带阴影开关的 Mesh
 * anchor 为 "bottom" 时几何体底面落在 y=0。
 */

import type * as T from 'three';
type Triple = readonly [number, number, number];
type Anchor = 'center' | 'bottom';
export function createPrimitives(THREE: typeof T) {
  const {
    BoxGeometry,
    CylinderGeometry,
    CatmullRomCurve3,
    TubeGeometry,
    BufferAttribute,
    Mesh,
    Vector3,
    Matrix4,
    Quaternion,
    Euler,
  } = THREE;
  const scratch = new Vector3();
  const tM = new Matrix4(),
    tQ = new Quaternion(),
    tE = new Euler(),
    tP = new Vector3(),
    tS = new Vector3();

  function boxGeometry(w: number, h: number, d: number, anchor: Anchor = 'center') {
    const g = new BoxGeometry(w, h, d),
      uv = g.attributes.uv,
      pos = g.attributes.position,
      nor = g.attributes.normal;
    for (let i = 0; i < uv.count; i++) {
      const nx = Math.abs(nor.getX(i)),
        ny = Math.abs(nor.getY(i));
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      if (nx > 0.5) uv.setXY(i, z, y);
      else if (ny > 0.5) uv.setXY(i, x, z);
      else uv.setXY(i, x, y);
    }
    if (anchor === 'bottom') g.translate(0, h / 2, 0);
    return g;
  }

  function roundedBoxGeometry(
    w: number,
    h: number,
    d: number,
    radius = 0.02,
    anchor: Anchor = 'center',
  ) {
    radius = Math.min(radius, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
    const g = new BoxGeometry(w, h, d, 3, 3, 3),
      pos = g.attributes.position,
      nor = g.attributes.normal,
      uv = g.attributes.uv;
    const hw = w / 2,
      hh = h / 2,
      hd = d / 2;
    // 把中间分段的顶点推到 (half - radius)，外层顶点留在 half
    const snap = (v: number, half: number) => {
      const a = Math.abs(v),
        s = Math.sign(v);
      return a > half - 1e-5 ? s * half : s * (half - radius);
    };
    for (let i = 0; i < pos.count; i++) {
      let x = snap(pos.getX(i), hw),
        y = snap(pos.getY(i), hh),
        z = snap(pos.getZ(i), hd);
      const cx = Math.max(-(hw - radius), Math.min(hw - radius, x));
      const cy = Math.max(-(hh - radius), Math.min(hh - radius, y));
      const cz = Math.max(-(hd - radius), Math.min(hd - radius, z));
      scratch.set(x - cx, y - cy, z - cz);
      if (scratch.lengthSq() > 1e-10) {
        scratch.normalize();
        const n0x = nor.getX(i),
          n0y = nor.getY(i),
          n0z = nor.getZ(i);
        const onEdges =
          (Math.abs(x) > hw - 1e-5 ? 1 : 0) +
          (Math.abs(y) > hh - 1e-5 ? 1 : 0) +
          (Math.abs(z) > hd - 1e-5 ? 1 : 0);
        if (onEdges >= 2) {
          x = cx + scratch.x * radius;
          y = cy + scratch.y * radius;
          z = cz + scratch.z * radius;
          nor.setXYZ(i, scratch.x, scratch.y, scratch.z);
        } else nor.setXYZ(i, n0x, n0y, n0z);
      }
      pos.setXYZ(i, x, y, z);
      const ax = Math.abs(nor.getX(i)),
        ay = Math.abs(nor.getY(i)),
        az = Math.abs(nor.getZ(i));
      if (ax >= ay && ax >= az) uv.setXY(i, z, y);
      else if (ay >= ax && ay >= az) uv.setXY(i, x, z);
      else uv.setXY(i, x, y);
    }
    if (anchor === 'bottom') g.translate(0, h / 2, 0);
    return g;
  }

  function cylinderGeometry(
    rTop: number,
    rBot: number,
    height: number,
    segments = 16,
    open = false,
    anchor: Anchor = 'center',
  ) {
    const g = new CylinderGeometry(rTop, rBot, height, segments, 1, open),
      uv = g.attributes.uv,
      pos = g.attributes.position,
      nor = g.attributes.normal;
    const circ = Math.PI * (rTop + rBot);
    for (let i = 0; i < uv.count; i++) {
      if (Math.abs(nor.getY(i)) > 0.9) uv.setXY(i, pos.getX(i), pos.getZ(i));
      else uv.setXY(i, uv.getX(i) * circ, pos.getY(i));
    }
    if (anchor === 'bottom') g.translate(0, height / 2, 0);
    return g;
  }

  function tubeGeometry(
    points: readonly (Triple | T.Vector3)[],
    radius = 0.03,
    radialSegments = 8,
    closed = false,
    tension = 0,
  ) {
    const pts = points.map((p) => ('isVector3' in p ? p : new Vector3(p[0], p[1], p[2])));
    const curve = new CatmullRomCurve3(pts, closed, 'catmullrom', tension);
    const len = curve.getLength();
    const segs = Math.max(2, Math.ceil(len / Math.max(0.08, radius * 3)));
    const g = new TubeGeometry(curve, Math.min(segs, 400), radius, radialSegments, closed),
      uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, uv.getX(i) * len, uv.getY(i) * Math.PI * 2 * radius);
    return g;
  }

  function applyTransform<G extends T.BufferGeometry>(
    geo: G,
    { p = [0, 0, 0], r = [0, 0, 0], s = 1 }: { p?: Triple; r?: Triple; s?: Triple | number } = {},
  ) {
    tE.set(r[0], r[1], r[2]);
    tQ.setFromEuler(tE);
    tP.set(p[0], p[1], p[2]);
    if (typeof s === 'number') tS.set(s, s, s);
    else tS.set(s[0], s[1], s[2]);
    tM.compose(tP, tQ, tS);
    geo.applyMatrix4(tM);
    return geo;
  }

  function setVertexColors<G extends T.BufferGeometry>(
    geo: G,
    color: Triple | ((x: number, y: number, z: number) => Triple),
  ) {
    const pos = geo.attributes.position,
      n = pos.count,
      arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const c = typeof color === 'function' ? color(pos.getX(i), pos.getY(i), pos.getZ(i)) : color;
      arr[i * 3] = c[0];
      arr[i * 3 + 1] = c[1];
      arr[i * 3 + 2] = c[2];
    }
    geo.setAttribute('color', new BufferAttribute(arr, 3));
    return geo;
  }

  function makeMesh(
    geo: T.BufferGeometry,
    mat: T.Material | T.Material[],
    { cast = true, recv = true } = {},
  ) {
    const m = new Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = recv;
    return m;
  }

  return {
    boxGeometry,
    roundedBoxGeometry,
    cylinderGeometry,
    tubeGeometry,
    applyTransform,
    setVertexColors,
    makeMesh,
  };
}

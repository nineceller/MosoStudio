/**
 * src/geom/index.ts - 共享几何工具层（L1 级，无状态，被 procgen 各模块共用）
 * 提取自原型 render 命名空间之前的共享段：$e / Wi / ot / Fn / Dc / Lc / Ii / Qi / sa / Ly / By
 *
 * createGeom(THREE) 返回绑定了 THREE 的工具集；与原型压缩名的对应：
 *   boxGeometry=$e  roundedBoxGeometry=Wi  cylinderGeometry=ot  tubeGeometry=Fn
 *   applyTransform=Dc  setVertexColors=Lc  makeMesh=Qi  mergeCompat=Ii  mergeGeometries=sa  mergeAttributes=Ly  mergeMeshes=By
 */

import { createPrimitives } from './primitives.ts';
import { createMerge } from './merge.ts';

export { createPrimitives, createMerge };

import type * as Three from 'three';
export type GeometryTools = ReturnType<typeof createPrimitives> & ReturnType<typeof createMerge>;
const cache = new WeakMap<typeof Three, GeometryTools>();

/** 按 THREE 实例缓存，同一 THREE 多次调用返回同一对象 */
export function createGeom(THREE: typeof Three) {
  let g = cache.get(THREE);
  if (!g) {
    g = { ...createPrimitives(THREE), ...createMerge(THREE) };
    cache.set(THREE, g);
  }
  return g;
}

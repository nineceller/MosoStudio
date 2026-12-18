/**
 * merge.js - BufferGeometry 合并
 * 提取自原型共享段 sa / Ly / Ii / By
 *
 * mergeGeometries / mergeAttributes 移植自 three.js r180 examples/jsm/utils/BufferGeometryUtils.js
 * （MIT License, Copyright © 2010-2025 three.js authors）。原型把它们内联进了打包产物，这里保持同一实现，
 * 不走 "three/addons" 导入，是为了让模块在只提供 ctx.THREE 的页面（包括注入到原型页面做金标对比时）也能加载。
 *
 *   mergeGeometries(list, useGroups)  与 BufferGeometryUtils.mergeGeometries 等价；属性不兼容时返回 null
 *   mergeCompat(list)                 原型 Ii：先补齐 uv / normal，任一几何有 color 则其余填白，
 *                                     剔除 position/normal/uv/color 以外的属性，索引/非索引混合时统一转非索引，
 *                                     合并失败时返回空 BufferGeometry
 *   mergeMeshes(root, opts)           原型 By：整棵树按材质/阴影/layers 分桶合并，noMerge 子树原样保留
 */

import type * as T from 'three';
type Attr = T.BufferAttribute | T.InterleavedBufferAttribute;
type Geo = T.BufferGeometry;
type Bucket = { mat: T.Material; geos: Geo[]; cast: boolean; recv: boolean; layers: number };
export function createMerge(THREE: typeof T) {
  const { BufferGeometry, BufferAttribute } = THREE;

  function mergeAttributes(attributes: Attr[]) {
    if (!attributes.length) return null;
    const first = attributes[0],
      { itemSize, normalized } = first;
    const TypedArray = first.array.constructor as T.TypedArrayConstructor;
    const gpuType = 'gpuType' in first ? first.gpuType : undefined;
    let arrayLength = 0;
    for (let i = 0; i < attributes.length; ++i) {
      const attribute = attributes[i];
      if (TypedArray !== attribute.array.constructor) {
        console.error(
          'THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes.',
        );
        return null;
      }
      if (itemSize !== attribute.itemSize) {
        console.error(
          'THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes.',
        );
        return null;
      }
      if (normalized !== attribute.normalized) {
        console.error(
          'THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes.',
        );
        return null;
      }
      if (gpuType !== ('gpuType' in attribute ? attribute.gpuType : undefined)) {
        console.error(
          'THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes.',
        );
        return null;
      }
      arrayLength += attribute.count * itemSize;
    }
    const array = new TypedArray(arrayLength);
    const result = new BufferAttribute(array, itemSize, normalized);
    let offset = 0;
    for (let i = 0; i < attributes.length; ++i) {
      const attribute = attributes[i];
      if ('isInterleavedBufferAttribute' in attribute) {
        const tupleOffset = offset / itemSize;
        for (let j = 0, l = attribute.count; j < l; j++)
          for (let c = 0; c < itemSize; c++)
            result.setComponent(j + tupleOffset, c, attribute.getComponent(j, c));
      } else {
        array.set(attribute.array, offset);
      }
      offset += attribute.count * itemSize;
    }
    if (gpuType !== undefined) result.gpuType = gpuType;
    return result;
  }

  function mergeGeometries(geometries: Geo[], useGroups = false) {
    if (!geometries.length) return null;
    const isIndexed = geometries[0].index !== null;
    const attributesUsed = new Set(Object.keys(geometries[0].attributes));
    const morphAttributesUsed = new Set(Object.keys(geometries[0].morphAttributes));
    const attributes: Record<string, Attr[]> = {},
      morphAttributes: Record<string, Attr[][]> = {};
    const morphTargetsRelative = geometries[0].morphTargetsRelative;
    const merged = new BufferGeometry();
    let offset = 0;
    for (let i = 0; i < geometries.length; ++i) {
      const geometry = geometries[i];
      let attributesCount = 0;
      if (isIndexed !== (geometry.index !== null)) {
        console.error(
          'THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ' +
            i +
            '. All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them.',
        );
        return null;
      }
      for (const name in geometry.attributes) {
        if (!attributesUsed.has(name)) {
          console.error(
            'THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ' +
              i +
              '. All geometries must have compatible attributes; make sure "' +
              name +
              '" attribute exists among all geometries, or in none of them.',
          );
          return null;
        }
        if (attributes[name] === undefined) attributes[name] = [];
        attributes[name].push(geometry.attributes[name]);
        attributesCount++;
      }
      if (attributesCount !== attributesUsed.size) {
        console.error(
          'THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ' +
            i +
            '. Make sure all geometries have the same number of attributes.',
        );
        return null;
      }
      if (morphTargetsRelative !== geometry.morphTargetsRelative) {
        console.error(
          'THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ' +
            i +
            '. .morphTargetsRelative must be consistent throughout all geometries.',
        );
        return null;
      }
      for (const name in geometry.morphAttributes) {
        if (!morphAttributesUsed.has(name)) {
          console.error(
            'THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ' +
              i +
              '.  .morphAttributes must be consistent throughout all geometries.',
          );
          return null;
        }
        if (morphAttributes[name] === undefined) morphAttributes[name] = [];
        const target = geometry.morphAttributes[name as keyof Geo['morphAttributes']];
        if (!target) return null;
        morphAttributes[name].push(target);
      }
      if (useGroups) {
        let count;
        if (geometry.index) count = geometry.index.count;
        else if (geometry.attributes.position !== undefined)
          count = geometry.attributes.position.count;
        else {
          console.error(
            'THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index ' +
              i +
              '. The geometry must have either an index or a position attribute',
          );
          return null;
        }
        merged.addGroup(offset, count, i);
        offset += count;
      }
    }
    if (isIndexed) {
      let indexOffset = 0;
      const mergedIndex = [];
      for (let i = 0; i < geometries.length; ++i) {
        const index = geometries[i].index!;
        for (let j = 0; j < index.count; ++j) mergedIndex.push(index.getX(j) + indexOffset);
        indexOffset += geometries[i].attributes.position.count;
      }
      merged.setIndex(mergedIndex);
    }
    for (const name in attributes) {
      const mergedAttribute = mergeAttributes(attributes[name]);
      if (!mergedAttribute) {
        console.error(
          'THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the ' +
            name +
            ' attribute.',
        );
        return null;
      }
      merged.setAttribute(name, mergedAttribute);
    }
    for (const name in morphAttributes) {
      const numMorphTargets = morphAttributes[name][0].length;
      if (numMorphTargets === 0) break;
      merged.morphAttributes = merged.morphAttributes || {};
      const output: Attr[] = [];
      merged.morphAttributes[name as keyof Geo['morphAttributes']] = output;
      for (let i = 0; i < numMorphTargets; ++i) {
        const morphAttributesToMerge = [];
        for (let j = 0; j < morphAttributes[name].length; ++j)
          morphAttributesToMerge.push(morphAttributes[name][j][i]);
        const mergedMorphAttribute = mergeAttributes(morphAttributesToMerge);
        if (!mergedMorphAttribute) {
          console.error(
            'THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the ' +
              name +
              ' morphAttribute.',
          );
          return null;
        }
        output.push(mergedMorphAttribute);
      }
    }
    return merged;
  }

  const KEEP = ['position', 'normal', 'uv', 'color'];
  function mergeCompat(list: Geo[]) {
    const geos = list.filter(Boolean).map((g) => {
      if (!g.attributes.uv)
        g.setAttribute(
          'uv',
          new BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2),
        );
      if (!g.attributes.normal) g.computeVertexNormals();
      return g;
    });
    if (!geos.length) return new BufferGeometry();
    const anyColor = geos.some((g) => g.attributes.color);
    const normalized = geos.map((g) => {
      if (anyColor && !g.attributes.color)
        g.setAttribute(
          'color',
          new BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3),
        );
      for (const key of Object.keys(g.attributes)) if (!KEEP.includes(key)) g.deleteAttribute(key);
      return g;
    });
    const allIndexed = normalized.every((g) => g.index),
      noneIndexed = normalized.every((g) => !g.index);
    const uniform =
      allIndexed || noneIndexed
        ? normalized
        : normalized.map((g) => (g.index ? g.toNonIndexed() : g));
    return mergeGeometries(uniform, false) || new BufferGeometry();
  }

  /**
   * 原型 By：把一棵 Object3D 树按 (材质, 阴影开关, layers) 分桶合并成少量 Mesh。
   * 带 userData.noMerge 的子树、SkinnedMesh / InstancedMesh / 多材质 Mesh 不合并，原样挂到结果组下（保留世界变换）。
   */
  function mergeMeshes(root: T.Object3D, { castShadow = true, receiveShadow = true } = {}) {
    root.updateMatrixWorld(true);
    const buckets = new Map<string, Bucket>(),
      keep: T.Mesh[] = [];
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      let p: T.Object3D | null = o,
        noMerge = false;
      for (; p; p = p.parent) {
        if (p.userData && p.userData.noMerge) {
          noMerge = true;
          break;
        }
      }
      if (
        noMerge ||
        o instanceof THREE.SkinnedMesh ||
        o instanceof THREE.InstancedMesh ||
        Array.isArray(o.material)
      ) {
        keep.push(o);
        return;
      }
      const key =
        o.material.uuid +
        (o.castShadow ? 'c' : 'n') +
        (o.receiveShadow ? 'r' : 'n') +
        ':' +
        o.layers.mask;
      if (!buckets.has(key))
        buckets.set(key, {
          mat: o.material,
          geos: [],
          cast: o.castShadow,
          recv: o.receiveShadow,
          layers: o.layers.mask,
        });
      const g = o.geometry.clone();
      g.applyMatrix4(o.matrixWorld);
      buckets.get(key)!.geos.push(g);
    });
    const out = new THREE.Group();
    for (const b of buckets.values()) {
      const m = new THREE.Mesh(mergeCompat(b.geos), b.mat);
      m.castShadow = b.cast && castShadow;
      m.receiveShadow = b.recv && receiveShadow;
      m.layers.mask = b.layers;
      out.add(m);
    }
    for (const o of keep) {
      o.updateMatrixWorld(true);
      const world = o.matrixWorld.clone();
      out.add(o);
      o.matrix.copy(world);
      o.matrix.decompose(o.position, o.quaternion, o.scale);
    }
    return out;
  }

  return { mergeAttributes, mergeGeometries, mergeCompat, mergeMeshes };
}

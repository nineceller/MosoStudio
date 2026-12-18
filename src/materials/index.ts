import type * as Three from 'three';
import { texture, project } from './texture.ts';
import { tint } from './tint.ts';
import { createRNG } from '../rng.ts';
import { defaults, patch, slots, type MaterialPatch } from './schema.ts';

import type { PBR } from './schema.ts';
interface Binding {
  slot: string;
  p: PBR;
}
export const binding = new WeakMap<Three.Object3D, Binding[]>();
function grainTexture(T: typeof Three) {
  const rng = createRNG(909),
    a = new Uint8Array(64 * 64 * 4);
  for (let i = 0; i < 4096; i++) {
    const n = 214 + 20 * rng() + 17 * Math.sin((i % 64) * 0.9 + Math.sin((i / 64) * 0.098) * 2);
    a.set([n, n, n, 255], i * 4);
  }
  const tex = new T.DataTexture(a, 64, 64);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export function createMaterials(T: typeof Three) {
  const definitions = new Map<string, Readonly<MaterialPatch>>();
  const pool = new Map<
    string,
    { material: Three.MeshStandardMaterial; users: number; mapKey: string }
  >();
  const maps = new Map<string, { map: Three.DataTexture; users: number }>();
  function register(id: string, value: MaterialPatch) {
    if (typeof id !== 'string' || !/^[a-z][\w.-]{0,63}$/i.test(id) || definitions.has(id))
      throw Error('材质标识无效或重复');
    definitions.set(id, Object.freeze(patch(value)));
  }
  // Return a detached snapshot so exported recipes never depend on this registry.
  function get(id: string) {
    const entry = definitions.get(id);
    if (!entry) throw Error('材质未注册：' + id);
    return { ...entry };
  }
  function stats() {
    return {
      materials: pool.size,
      textures: maps.size,
      references: Array.from(pool.values()).reduce((sum, r) => sum + r.users, 0),
    };
  }
  const api = {
    register,
    get,
    validate: patch,
    stats,
    slots: (id: keyof typeof slots) => [...slots[id]],
  };
  function scope(overrides: Record<string, MaterialPatch> = {}) {
    const info = new Map<Three.Material, Binding>();
    function bind(o: Three.Mesh) {
      const a = Array.isArray(o.material) ? o.material : [o.material];
      if (a.some((m) => info.get(m)?.p.pattern && info.get(m)?.p.pattern !== 'none'))
        project(T, o.geometry);
      binding.set(
        o,
        a.map((m) => info.get(m)!),
      );
    }
    const held = new Set<string>();
    let released = false;
    function surface(slot: string, base: MaterialPatch, shade = 1) {
      if (released) throw Error('材质作用域已释放');
      const p = { ...defaults, ...patch(base), ...overrides[slot] };
      if (!Number.isFinite(shade) || shade < 0) throw Error('无效材质亮度');
      const snapshot = { slot, p: { ...p } };
      if (shade !== 1) p.color = tint(T, p.color, shade);
      const key = JSON.stringify([slot, p, snapshot.p.color]);
      let rec = pool.get(key);
      if (!rec) {
        const {
          pattern,
          strength,
          textureScale,
          textureSeed,
          grain: useGrain,
          doubleSided,
          ...params
        } = p;
        const transparent = p.opacity < 1;
        const material = new T.MeshStandardMaterial({
          ...params,
          transparent,
          depthWrite: !transparent,
          side: doubleSided ? T.DoubleSide : T.FrontSide,
        });
        const mapKey =
          pattern === 'none'
            ? useGrain
              ? 'grain'
              : ''
            : JSON.stringify([pattern, strength, textureScale, textureSeed]);
        if (mapKey) {
          let entry = maps.get(mapKey);
          if (!entry) {
            entry = { map: mapKey === 'grain' ? grainTexture(T) : texture(T, p), users: 0 };
            maps.set(mapKey, entry);
          }
          entry.users++;
          material.map = entry.map;
        }
        rec = { material, users: 0, mapKey };
        pool.set(key, rec);
      }
      if (!held.has(key)) {
        held.add(key);
        rec.users++;
      }
      info.set(rec.material, snapshot);
      return rec.material;
    }
    function material(color: string, flatShading = false, grain = false) {
      return surface('', { color, flatShading, grain });
    }
    function dispose() {
      if (released) return;
      released = true;
      for (const key of held) {
        const rec = pool.get(key)!;
        if (--rec.users) continue;
        pool.delete(key);
        rec.material.dispose();
        const entry = maps.get(rec.mapKey);
        if (entry && !--entry.users) {
          entry.map.dispose();
          maps.delete(rec.mapKey);
        }
      }
      held.clear();
    }
    return { surface, material, dispose, bind };
  }
  return { api, scope, resources: () => pool.size + maps.size };
}

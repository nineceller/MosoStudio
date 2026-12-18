// Geometry and RNG adapted from jimao-engine 06d3204, src/core/rng.js and src/geom.
import { createGeom } from './geom/index.js';
import { createRNG } from './rng.ts';
import { models } from './models.ts';
import type {
  Asset,
  Assembly,
  Recipe,
  Instance,
  Params,
  ModelId,
  Field,
  BuildContext,
  Transform,
  Transforms,
} from './types.ts';
import type * as Three from 'three';
export type * from './types.ts';
type Definition = {
  title: string;
  tag: string;
  revision?: number;
  random?: boolean;
  fields: Record<string, Field>;
  build(ctx: BuildContext<Params[ModelId]>): void;
};
type Resource = Three.MeshStandardMaterial | Three.DataTexture;
function record(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === 'object' && !Array.isArray(x);
}
export { createMoso as createForge };
export function createMoso(T: typeof Three) {
  const geom = createGeom(T),
    registry = new Map<string, Definition>(),
    pool = new Map<string, { obj: Resource; n: number }>();
  function register(id: string, def: Definition) {
    if (registry.has(id) || !def.build) throw Error('生成器冲突或缺失');
    registry.set(id, def);
  }
  for (const [id, d] of Object.entries(models)) register(id, d);
  function recipe<K extends ModelId>(
    id: K,
    params?: Partial<Params[NoInfer<K>]>,
    seed?: number,
  ): Recipe<K>;
  function recipe(id: 'staticMesh', params: Params['staticMesh']): Recipe<'staticMesh'>;
  function recipe(id: string, params: unknown = {}, seed = 702): Recipe {
    return parseRecipe(id, params, seed);
  }
  function parseRecipe(id: string, params: unknown = {}, seed: unknown = 702): Recipe {
    if (!record(params)) throw Error('未知参数');
    if (id === 'staticMesh') {
      const parts = params?.parts;
      let total = 0;
      if (
        !Array.isArray(parts) ||
        !parts.length ||
        parts.length > 128 ||
        Object.keys(params).length !== 1
      )
        throw Error('外部网格数量应为 1–128');
      const clean = parts.map((part: unknown) => {
        if (!record(part)) throw Error('网格无效');
        const { color, points } = part;
        if (
          typeof color !== 'string' ||
          !/^#[0-9a-f]{6}$/i.test(color) ||
          !Array.isArray(points) ||
          !points.length ||
          points.length % 9 ||
          (total += points.length) > 90000 ||
          !points.every((x) => Number.isFinite(x) && Math.abs(x) <= 10000)
        )
          throw Error('外部网格数据无效');
        return { color, points: points.slice() };
      });
      return {
        format: 'moso.asset',
        version: 1,
        generator: id,
        revision: 1,
        unit: 'm',
        up: 'Y',
        front: '+Z',
        origin: 'bottom-center',
        seed: 702,
        params: { parts: clean },
      };
    }
    const def = registry.get(id);
    if (
      !def ||
      typeof seed !== 'number' ||
      !Number.isInteger(seed) ||
      seed < 0 ||
      seed > 4294967295
    )
      throw Error('生成器或种子无效');
    if (
      !params ||
      typeof params !== 'object' ||
      Array.isArray(params) ||
      Object.keys(params).some((k) => !Object.hasOwn(def.fields, k))
    )
      throw Error('未知参数');
    const values: Record<string, string | number> = {};
    for (const [k, field] of Object.entries(def.fields)) {
      const [label, init] = field;
      const v = Object.hasOwn(params, k) ? params[k] : init;
      if (field.length === 2) {
        if (typeof v !== 'string' || !/^#[0-9a-f]{6}$/i.test(v)) throw Error('参数无效：' + label);
      } else if (
        typeof v !== 'number' ||
        !Number.isFinite(v) ||
        v < field[2] ||
        v > field[3] ||
        (field[4] === 1 && !Number.isInteger(v))
      )
        throw Error('参数无效：' + label);
      if (typeof v !== 'string' && typeof v !== 'number') throw Error('参数类型错误');
      values[k] = v;
    }
    return {
      format: 'moso.asset',
      version: 1,
      generator: id,
      revision: def.revision ?? 1,
      unit: 'm',
      up: 'Y',
      front: '+Z',
      origin: 'bottom-center',
      seed,
      params: values,
    } as Recipe<ModelId>;
  }
  function combine(items: Recipe[], transforms?: Transforms): Assembly {
    return parseAssembly(items, transforms);
  }
  function parseAssembly(items: unknown, transforms: unknown): Assembly {
    if (!Array.isArray(items) || items.length < 2 || items.length > 16)
      throw Error('组合需要 2–16 个成员');
    const data: Assembly = {
      format: 'moso.assembly',
      version: 1,
      generator: 'assembly',
      unit: 'm',
      up: 'Y',
      front: '+Z',
      items: items.map((item: unknown) => {
        if (!record(item) || item.generator === 'assembly') throw Error('暂不支持嵌套组合');
        const r = validate(item);
        if (r.generator === 'assembly') throw Error('嵌套组合');
        return r;
      }),
    };
    if (transforms !== undefined)
      data.transforms = validate({ ...data.items[0], transforms }).transforms;
    return data;
  }
  function validate(raw: unknown): Asset {
    if (!record(raw)) throw Error('无效配方');
    let input = raw;
    if (input.generator === 'assembly') {
      const d = parseAssembly(input.items, input.transforms);
      for (const k of ['format', 'version', 'unit', 'up', 'front'] as const)
        if (input[k] !== d[k]) throw Error('组合字段无效');
      return d;
    }
    if (input?.format === 'bagua.forge' && input.version === 1)
      input = { ...input, format: 'moso.asset' };
    if (typeof input.generator !== 'string') throw Error('生成器无效');
    const r = parseRecipe(input.generator, input.params, input.seed);
    for (const k of Object.keys(r) as (keyof Recipe)[])
      if (k !== 'params' && input[k] !== r[k]) throw Error('不支持的资产字段：' + k);
    if (!input.params || Object.keys(input.params).length !== Object.keys(r.params).length)
      throw Error('配方不完整');
    if (input.transforms !== undefined) {
      const t = input.transforms;
      if (!t || typeof t !== 'object' || Array.isArray(t)) throw Error('部件变换格式错误');
      r.transforms = {};
      for (const [id, v] of Object.entries(t)) {
        if (
          !/^.{1,32}:\d{1,3}(:\d{1,3})?$/.test(id) ||
          !Array.isArray(v) ||
          v.length !== 10 ||
          !v.every((x) => Number.isFinite(x) && Math.abs(x) <= 10000) ||
          Math.abs(Math.hypot(...v.slice(3, 7)) - 1) > 1e-5 ||
          v.slice(7).some((x) => x < 0.001)
        )
          throw Error('无效部件变换');
        r.transforms[id] = v.slice() as Transform;
      }
    }
    return r;
  }
  function build(input: Asset): Instance {
    const data = validate(input),
      root = new T.Group(),
      owned = new Set<Three.BufferGeometry>(),
      held = new Set<string>();
    root.name = data.generator;
    root.userData.recipe = data;
    function share<R extends Resource>(k: string, fn: () => R): R {
      let rec = pool.get(k);
      if (!rec) {
        rec = { obj: fn(), n: 0 };
        pool.set(k, rec);
      }
      if (!held.has(k)) {
        held.add(k);
        rec.n++;
      }
      return rec.obj as R;
    }
    function material(color: string, flat = false, grain = false) {
      const map = grain
        ? share('grain', () => {
            const rng = createRNG(909),
              a = new Uint8Array(64 * 64 * 4);
            for (let i = 0; i < 4096; i++) {
              const n =
                214 + 20 * rng() + 17 * Math.sin((i % 64) * 0.9 + Math.sin((i / 64) * 0.098) * 2);
              a.set([n, n, n, 255], i * 4);
            }
            const tex = new T.DataTexture(a, 64, 64);
            tex.wrapS = tex.wrapT = T.RepeatWrapping;
            tex.needsUpdate = true;
            return tex;
          })
        : null;
      return share(
        [color, flat, grain].join('/'),
        () =>
          new T.MeshStandardMaterial({
            color,
            flatShading: flat,
            roughness: 0.8,
            map,
            side: T.DoubleSide,
          }),
      );
    }
    function mesh(
      name: string,
      g: Three.BufferGeometry,
      m: Three.Material | Three.Material[],
      x = 0,
      y = 0,
      z = 0,
    ) {
      owned.add(g);
      const o = new T.Mesh(g, m);
      o.name = name;
      o.position.set(x, y, z);
      root.add(o);
      return o;
    }
    const members: Instance[] = [];
    let released = false;
    function dispose() {
      if (released) return;
      released = true;
      root.removeFromParent();
      for (const a of members) a.dispose();
      for (const g of owned) g.dispose();
      for (const key of held) {
        const e = pool.get(key)!;
        if (!--e.n) {
          e.obj.dispose();
          pool.delete(key);
        }
      }
    }
    try {
      if (data.generator === 'assembly') {
        let x = 0;
        for (const item of data.items) {
          const a = build(item);
          members.push(a);
          const bounds = new T.Box3().setFromObject(a.root, true);
          a.root.position.x = x - bounds.min.x;
          x += bounds.max.x - bounds.min.x + 0.15;
          a.root.name = (registry.get(item.generator)?.title ?? '静态网格') + ' ' + members.length;
          a.root.userData.partId = 'member:' + members.length;
          root.add(a.root);
        }
      } else if (data.generator === 'staticMesh') {
        for (const { points, color } of data.params.parts) {
          const g = new T.BufferGeometry();
          g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
          g.computeVertexNormals();
          mesh('静态网格', g, material(color, true));
        }
      } else
        registry
          .get(data.generator)!
          .build({ T, geom, material, mesh, rng: createRNG(data.seed), p: data.params });
      const box = new T.Box3().setFromObject(root, true),
        c = box.getCenter(new T.Vector3());
      if (box.isEmpty()) throw Error('空资产');
      for (const child of root.children) child.position.sub(new T.Vector3(c.x, box.min.y, c.z));
      root.updateMatrixWorld(true);
      const counters = new Map<string, number>(),
        base = new Map<string, { p: Three.Vector3; q: Three.Quaternion; s: Three.Vector3 }>();
      for (const o of root.children) {
        const n = counters.get(o.name) ?? 0;
        counters.set(o.name, n + 1);
        const id = (o.userData.partId ??= o.name + ':' + n);
        base.set(id, { p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone() });
        const t = data.transforms?.[id];
        if (!t) continue;
        o.position.add(new T.Vector3().fromArray(t));
        o.quaternion.multiply(new T.Quaternion().fromArray(t, 3));
        o.scale.multiply(new T.Vector3().fromArray(t, 7));
      }
      root.updateMatrixWorld(true);
      function capture(o: Three.Object3D) {
        const id = o.userData.partId,
          b = base.get(id);
        if (!b || o.parent !== root) throw Error('部件不属于此模型');
        const v = [
          ...o.position.clone().sub(b.p).toArray(),
          ...b.q.clone().invert().multiply(o.quaternion).normalize().toArray(),
          ...o.scale.clone().divide(b.s).toArray(),
        ];
        data.transforms = validate({
          ...data,
          transforms: { ...data.transforms, [id]: v },
        }).transforms;
      }
      return { root, recipe: data, dispose, capture };
    } catch (e) {
      dispose();
      throw e;
    }
  }
  return { register, registry, geom, recipe, combine, validate, build, resources: () => pool.size };
}

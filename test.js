import assert from 'node:assert/strict';
import fs from 'node:fs';
import { importGLB } from './studio/glb.ts';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
{
  globalThis.FileReader = class {
    async readAsArrayBuffer(blob) {
      this.result = await blob.arrayBuffer();
      this.onloadend();
    }
  };
  const f = createForge(current),
    exporter = new GLTFExporter();
  const mesh = new current.Mesh(
    new current.BoxGeometry(),
    new current.MeshStandardMaterial({ color: 0x556677 }),
  );
  const binary = await exporter.parseAsync(mesh, { binary: true });
  const r = await importGLB(binary, f);
  assert.equal(r.params.parts[0].points.length, 108);
  assert.equal(r.params.parts[0].color, '#556677');
  const painted = {
    ...r,
    materials: { surface: { metalness: 0.85, roughness: 0.32, color: '#a96435' } },
  };
  for (const data of [
    r,
    f.recipe('basics'),
    f.combine([f.recipe('grandma'), f.recipe('boy')]),
    f.combine([f.recipe('deer'), f.recipe('duck')]),
    f.combine([r, r]),
    painted,
    f.combine([painted, r]),
  ]) {
    const a = f.build(data);
    const bytes = await exporter.parseAsync(a.root, { binary: true });
    assert.deepEqual(await importGLB(bytes, f), data);
    a.dispose();
  }
  await assert.rejects(importGLB(binary.slice(0, 16), f));
  assert.equal(f.resources(), 0);
  delete globalThis.FileReader;
  console.log('GLB static, native and assembly round trips OK');
}
import { library } from './studio/library.ts';
import * as current from 'three';
import * as legacy from 'three-r170';
import { createForge } from './src/index.js';
{
  const f = createForge(current),
    rows = new Map();
  const store = {
    get length() {
      return rows.size;
    },
    key: (i) => [...rows.keys()][i],
    getItem: (k) => rows.get(k) ?? null,
    setItem: (k, v) => rows.set(k, v),
  };
  const db = library(store, f.validate),
    r = f.recipe('pine');
  r.transforms = { 'branch:1:1': [1, 0, 0, 0, 0, 0, 1, 1, 1, 1] };
  const a = db.save(null, 'A', r),
    b = db.save(null, 'B', r);
  assert.notEqual(a.id, b.id);
  let d = db.save(a, 'A', { ...r, seed: 20 });
  assert.deepEqual(d.past[0].recipe, r);
  assert.throws(() => db.save(a, 'stale', r));
  assert.throws(() => db.save(b, ' ', r));
  d = db.save(d, '恢复', d.past[0].recipe);
  assert.equal(d.version, 3);
  for (let i = 0; i < 12; i++) d = db.save(d, 'A', { ...r, seed: i });
  assert.equal(d.past.length, 10);
  assert.deepEqual(library(store, f.validate).read(b.id).recipe, r);
  store.removeItem = (k) => rows.delete(k);
  assert.equal(db.favorite(d.id), true);
  const renamed = db.save(d, '新名称', d.recipe);
  assert.equal(renamed.favorite, true);
  assert.equal(renamed.version, d.version);
  assert.throws(() => db.remove(d));
  db.remove(renamed);
  assert.equal(db.list().docs.length, 1);
  store.setItem('moso:assets:1:bad', '{');
  assert.equal(db.list().skipped, 1);
  store.setItem = () => {
    throw Error('quota');
  };
  assert.throws(() => db.save(b, 'B', { ...r, seed: 5 }), /quota/);
  assert.deepEqual(db.read(b.id), b);
  console.log('Offline documents and revisions OK');
  for (const T of [current, legacy]) {
    const m = createForge(T),
      pair = m.combine([r, m.recipe('rock')]);
    const a = m.build(pair),
      member = a.root.children[1];
    member.position.z += 2;
    member.rotateY(0.5);
    a.capture(member);
    member.updateMatrix();
    const reload = m.build(JSON.parse(JSON.stringify(a.recipe)));
    assert(
      reload.root.children[1].matrix.elements.every(
        (x, i) => Math.abs(x - member.matrix.elements[i]) < 1e-12,
      ),
    );
    assert.throws(() => m.combine([pair, r]));
    assert.throws(() => m.combine(Array(17).fill(r)));
    a.dispose();
    reload.dispose();
    assert.equal(m.resources(), 0);
    console.log(T.REVISION, 'assembly OK');
  }
}
for (const T of [legacy, current]) {
  const f = createForge(T);
  for (const [id, d] of f.registry) {
    const r = JSON.parse(fs.readFileSync(new URL(`examples/${id}.moso.json`, import.meta.url)));
    assert.deepEqual(f.validate({ ...r, format: 'bagua.forge' }), r);
    const a = f.build(r),
      b = f.build(JSON.parse(JSON.stringify(a.recipe)));
    assert.deepEqual(
      a.root.children.map((m) => m.geometry.attributes.position.array),
      b.root.children.map((m) => m.geometry.attributes.position.array),
    );
    assert.throws(() => f.build({ ...r, revision: 444 }));
    assert.throws(() => f.build({ ...r, params: { ...r.params, bad: 1 } }));
    if (d.random) {
      const alt = f.build({ ...r, seed: 77 });
      assert.notDeepEqual(
        alt.root.children.map((m) => [m.position, m.scale, m.geometry.attributes.position.array]),
        a.root.children.map((m) => [m.position, m.scale, m.geometry.attributes.position.array]),
      );
      alt.dispose();
    }
    for (const k of [2, 3]) {
      let q = f.build(
        f.recipe(
          id,
          Object.fromEntries(Object.entries(d.fields).map(([key, v]) => [key, v[k] ?? v[1]])),
        ),
      );
      let bb = new T.Box3().setFromObject(q.root, true),
        c = bb.getCenter(new T.Vector3());
      assert(Math.abs(bb.min.y) + Math.abs(c.x) + Math.abs(c.z) < 1e-5);
      for (let m of q.root.children) {
        for (let attr of Object.values(m.geometry.attributes))
          assert(attr.array.every(Number.isFinite));
        if (m.geometry.index)
          assert(m.geometry.index.array.every((v) => v < m.geometry.attributes.position.count));
      }
      q.dispose();
    }
    if (['人物', '动物'].includes(d.tag)) {
      const bounds = new T.Box3().setFromObject(a.root, true);
      assert(Math.abs(bounds.max.y - r.params.height) < 1e-5);
      assert.equal(
        new Set(a.root.children.map((o) => o.userData.partId)).size,
        a.root.children.length,
      );
      assert.equal(a.root.children.filter((o) => o.name === '眼睛').length, 2);
      assert(
        a.root.children.every((o) => o.geometry.attributes.normal.array.every(Number.isFinite)),
      );
      const colors = f.materials.slots(id);
      for (const key of colors) {
        const painted = f.build({ ...r, materials: { [key]: { color: '#123456' } } });
        assert(
          painted.root.children.some((o) => o.material.color.getHexString() === '123456'),
          id + ':' + key,
        );
        painted.dispose();
      }
    }
    if (id === 'mask') {
      const ray = new T.Raycaster(new T.Vector3(0.142, 0.387, 2), new T.Vector3(0, 0, -1));
      assert.equal(ray.intersectObject(a.root, true).length, 0);
      ray.ray.origin.x = 0;
      assert(ray.intersectObject(a.root, true).length > 0);
    }
    const o = a.root.children.at(-1);
    o.position.x += 0.32;
    o.rotateY(0.47);
    o.scale.z *= 1.2;
    a.capture(o);
    o.updateMatrix();
    const reload = f.build(JSON.parse(JSON.stringify(a.recipe)));
    assert(
      reload.root.children
        .at(-1)
        .matrix.elements.every((v, i) => Math.abs(v - o.matrix.elements[i]) < 1e-7),
    );
    reload.dispose();
    assert.throws(() => f.build({ ...r, transforms: { 'bad:0': [0] } }));
    if (id === 'pine') {
      const twig = a.root.children.find((x) => x.userData.partId === 'branch:2:1');
      twig.position.x += 1;
      a.capture(twig);
      const change = { ...a.recipe, params: { ...r.params, density: 5 } },
        alt = f.build(change),
        raw = f.build({ ...change, transforms: undefined });
      const x = (t) => t.root.children.find((m) => m.userData.partId === 'branch:2:1').position.x;
      assert(Math.abs(x(alt) - x(raw) - 1) < 1e-7);
      alt.dispose();
      raw.dispose();
    }
    a.dispose();
    a.dispose();
    assert(f.resources() > 0);
    b.dispose();
    assert.equal(f.resources(), 0);
    console.log(T.REVISION, id, 'OK');
  }
}

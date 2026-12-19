import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as current from 'three';
import * as legacy from 'three-r170';
import { createMoso } from 'moso-studio';
import { createMoso as fromSDK } from '../dist/moso-core.js';

for (const [T, make] of [
  [legacy, createMoso],
  [current, createMoso],
  [current, fromSDK],
]) {
  const f = make(T);
  const hashes = new Set();
  for (const pattern of ['wood', 'rock', 'leather', 'fabric', 'metal']) {
    const r = f.recipe('feather');
    r.materials = { vane: { pattern } };
    function sample(seed) {
      r.materials.vane.textureSeed = seed;
      const a = f.build(r),
        b = f.build(JSON.parse(JSON.stringify(r)));
      const m = a.root.children[0];
      assert(m.geometry.attributes.uv);
      const t = m.material[0].map;
      assert.equal(t, b.root.children[0].material[0].map);
      const hash = createHash('sha256').update(t.image.data).digest('hex');
      a.dispose();
      b.dispose();
      assert.equal(f.resources(), 0);
      return hash;
    }
    const hash = sample(10);
    assert.equal(hash, sample(10));
    assert.notEqual(hash, sample(11));
    hashes.add(hash);
  }
  assert.equal(hashes.size, 5);
  for (const v of [{ pattern: 'bad' }, { textureSeed: 1.1 }, { strength: 2 }, { textureScale: 0 }])
    assert.throws(() => f.materials.validate(v));
}
for (const [T, create] of [
  [legacy, createMoso],
  [current, createMoso],
  [current, fromSDK],
]) {
  const f = create(T),
    m = f.materials;
  assert.deepEqual(m.slots('mask'), ['shell', 'edge', 'trim']);
  m.register('bronze', { color: '#Ac743A', metalness: 0.87, roughness: 0.27 });
  assert.throws(() => m.register('bronze', {}));
  assert.throws(() => m.get('absent'));
  const snapshot = m.get('bronze');
  snapshot.color = '#ffffff';
  assert.equal(m.get('bronze').color, '#ac743a');
  const r = f.recipe('mask');
  r.materials = {
    trim: m.get('bronze'),
    shell: { opacity: 0.65, emissive: '#013355', emissiveIntensity: 2, doubleSided: false },
  };
  assert.deepEqual(create(T).validate(JSON.parse(JSON.stringify(r))), r);
  for (const bad of [
    { trim: { metalness: 2 } },
    { trim: { roughness: NaN } },
    { trim: { opacity: -1 } },
    { shell: { grain: 1 } },
    { edge: { emissive: 'red' } },
    { trim: { lights: 1 } },
    { missing: {} },
    null,
    [],
  ])
    assert.throws(() => f.build({ ...r, materials: bad }));
  assert.equal(f.resources(), 0);
  const a = f.build(r),
    b = f.build(r),
    c = f.build(f.recipe('mask'));
  const gold = a.root.children[1].material,
    shell = a.root.children[0].material[0];
  assert.equal(gold, b.root.children[1].material);
  assert.notEqual(gold, c.root.children[1].material);
  assert.equal(gold.metalness, 0.87);
  assert.equal(gold.roughness, 0.27);
  assert.equal(gold.color.getHexString(), 'ac743a');
  assert.equal(shell.emissiveIntensity, 2);
  assert.equal(shell.side, T.FrontSide);
  assert.ok(shell.transparent && !shell.depthWrite);
  assert.equal(shell.map, c.root.children[0].material[0].map);
  assert.equal(m.stats().textures, 1);
  assert.equal(m.stats().references, 9);
  let releases = 0,
    textureReleases = 0;
  gold.addEventListener('dispose', () => releases++);
  shell.map.addEventListener('dispose', () => textureReleases++);
  a.dispose();
  a.dispose();
  assert.equal(releases, 0);
  b.dispose();
  assert.equal(releases, 1);
  assert.equal(textureReleases, 0);
  c.dispose();
  assert.equal(textureReleases, 1);
  const pine = f.recipe('pine');
  pine.materials = { needles: { color: '#87cc33', roughness: 0.2 } };
  const trees = f.build(f.combine([pine, pine]));
  const needles = trees.root.children[0].children.filter((o) => o.name === '针叶簇');
  assert.ok(new Set(needles.map((o) => o.material.color.getHex())).size > 1);
  assert.ok(needles.every((o) => o.material.roughness === 0.2));
  trees.dispose();
  assert.equal(f.resources(), 0);
  console.log('PBR snapshots, validation, pooling and disposal OK', T.REVISION);
}
const f = createMoso(current),
  h = createHash('sha256');
// Freeze the original five-generator corpus to retain the pre-expansion baseline.
for (const id of ['pine', 'rock', 'feather', 'mask', 'basics'])
  for (const seed of [0, 702, 98765]) {
    const a = f.build(f.recipe(id, {}, seed));
    for (const m of a.root.children)
      for (const v of [m.material].flat()) {
        h.update(
          JSON.stringify([
            v.color.toArray(),
            v.flatShading,
            v.roughness,
            v.metalness,
            v.opacity,
            v.emissive.toArray(),
            v.emissiveIntensity,
            v.side,
            v.depthWrite,
            v.transparent,
          ]),
        );
        if (v.map) h.update(v.map.image.data);
      }
    a.dispose();
  }
const fingerprint = h.digest('hex');
console.log('15 material fingerprint', fingerprint);
assert.equal(fingerprint, 'b1d49d7ab08cd0a5dfd800b31b145990a5cd67bb1be56fb426eb2165353eefcf');

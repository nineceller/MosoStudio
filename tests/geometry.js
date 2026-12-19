import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import * as T from 'three';
import * as legacy from 'three-r170';
import { createMoso } from 'moso-studio';
for (const api of [T, legacy]) {
  const g = createMoso(api).geom;
  assert.equal(g, createMoso(api).geom);
  const box = g.boxGeometry(1, 2, 3, 'bottom');
  box.computeBoundingBox();
  assert.equal(box.boundingBox.min.y, 0);
  const joined = g.mergeGeometries([box, box], true);
  assert.equal(joined.groups.length, 2);
  assert.equal(joined.index.count, 2 * box.index.count);
  const mat = new api.MeshBasicMaterial(),
    root = new api.Group();
  root.add(g.makeMesh(box, mat), g.makeMesh(box, mat));
  const output = g.mergeMeshes(root);
  assert.equal(output.children.length, 1);
  assert.equal(output.children[0].geometry.index.count, joined.index.count);
  output.children[0].geometry.dispose();
  joined.dispose();
  box.dispose();
  mat.dispose();
}
const f = createMoso(T),
  h = createHash('sha256');
// Freeze the original five-generator corpus to retain the pre-expansion baseline.
for (const id of ['pine', 'rock', 'feather', 'mask', 'basics'])
  for (const seed of [0, 702, 98765]) {
    const a = f.build(f.recipe(id, {}, seed));
    for (const m of a.root.children) {
      h.update(JSON.stringify([m.matrix.elements, m.geometry.groups, m.userData.partId]));
      for (const v of Object.values(m.geometry.attributes)) h.update(v.array);
      if (m.geometry.index) h.update(m.geometry.index.array);
    }
    a.dispose();
  }
console.log('15 model fingerprint', h.digest('hex'));

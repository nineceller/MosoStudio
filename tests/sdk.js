import assert from 'node:assert/strict';
import { createMoso } from '../dist/moso-core.js';
import { createMoso as source } from 'moso-studio';
import * as T from 'three';
const a = createMoso(T),
  b = source(T);
for (const id of b.registry.keys()) {
  const recipe = b.recipe(id),
    x = a.build(recipe),
    y = b.build(recipe);
  assert.deepEqual(x.recipe, y.recipe);
  assert.equal(x.root.children.length, y.root.children.length);
  x.root.children.forEach((mesh, i) => {
    const ref = y.root.children[i];
    assert.deepEqual(mesh.matrix.elements, ref.matrix.elements);
    assert.deepEqual(
      mesh.geometry.attributes.position.array,
      ref.geometry.attributes.position.array,
    );
  });
  x.dispose();
  y.dispose();
}
assert.equal(a.resources() + b.resources(), 0);
console.log('Standalone ESM SDK matches source for all generators');

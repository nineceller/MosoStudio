import { createMoso } from 'moso-studio';
import type { Recipe } from 'moso-studio';
import * as T from 'three';
const m = createMoso(T);
const pine: Recipe<'pine'> = m.recipe('pine', { height: 5 });
const pair = m.combine([pine, m.recipe('mask')]);
m.build(pair);
m.materials.register('copper', { metalness: 0.8 });
pine.materials = { bark: m.materials.get('copper') };
// @ts-expect-error a pine has no mask trim
pine.materials = { trim: { roughness: 0.3 } };
// @ts-expect-error numeric roughness only
m.materials.register('invalid', { roughness: 'high' });
// @ts-expect-error numeric parameter
m.recipe('pine', { height: '5' });
// @ts-expect-error mask-only field
m.recipe('pine', { eye: 0.1 });
// @ts-expect-error nested assembly
m.combine([pine, pair]);
// @ts-expect-error static meshes require geometry
m.recipe('staticMesh');

import { createMoso } from 'moso-studio';
import type { Recipe } from 'moso-studio';
import * as T from 'three';
const m = createMoso(T);
const pine: Recipe<'pine'> = m.recipe('pine', { height: 5 });
const pair = m.combine([pine, m.recipe('mask')]);
m.build(pair);
// @ts-expect-error numeric parameter
m.recipe('pine', { height: '5' });
// @ts-expect-error mask-only field
m.recipe('pine', { eye: 0.1 });
// @ts-expect-error nested assembly
m.combine([pine, pair]);
// @ts-expect-error static meshes require geometry
m.recipe('staticMesh');

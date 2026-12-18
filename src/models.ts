import type { Generator, ModelId, Params } from './types.ts';
import { pine } from './generators/pine.ts';
import { rock } from './generators/rock.ts';
import { feather } from './generators/feather.ts';
import { mask } from './generators/mask.ts';
import { basics } from './generators/basics.ts';
export const models: { [K in ModelId]: Generator<Params[K]> } = {
  pine,
  rock,
  feather,
  mask,
  basics,
};

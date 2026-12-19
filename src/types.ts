import type * as T from 'three';
import type { RNG } from './rng.ts';

import type { GeometryTools } from './geom/index.ts';
import type { MaterialPatch, Slot } from './materials/schema.ts';
export type { PBR, MaterialPatch, Slot } from './materials/schema.ts';
import type { Human } from './generators/people.ts';
import type { Animal } from './generators/animals.ts';
export interface Params {
  cat: Animal;
  dog: Animal;
  rabbit: Animal;
  horse: Animal;
  cow: Animal;
  sheep: Animal;
  pig: Animal;
  fox: Animal;
  deer: Animal;
  bear: Animal;
  chicken: Animal;
  duck: Animal;
  man: Human;
  woman: Human;
  boy: Human;
  girl: Human;
  grandpa: Human;
  grandma: Human;
  pine: {
    height: number;
    width: number;
    layers: number;
    density: number;
    leaf: string;
    wood: string;
  };
  rock: { width: number; height: number; rough: number; detail: number; tone: string };
  feather: {
    length: number;
    width: number;
    curve: number;
    twist: number;
    color: string;
    stripe: string;
  };
  mask: { bend: number; eye: number; depth: number; wood: string; trim: string };
  basics: { size: number; radius: number; tone: string };
  staticMesh: { parts: { color: string; points: number[] }[] };
}
export type ModelId = Exclude<keyof Params, 'staticMesh'>;
export type Transform = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];
export type Transforms = Record<string, Transform>;
interface Base {
  version: 1;
  unit: 'm';
  up: 'Y';
  front: '+Z';
  transforms?: Transforms;
}
export type Recipe<K extends keyof Params = keyof Params> = {
  [I in K]: Base & {
    format: 'moso.asset';
    generator: I;
    revision: number;
    origin: 'bottom-center';
    seed: number;
    params: Params[I];
    materials?: Partial<Record<Slot<I>, MaterialPatch>>;
  };
}[K];
export interface Assembly extends Base {
  format: 'moso.assembly';
  generator: 'assembly';
  items: Recipe[];
}
export type Asset = Recipe | Assembly;
export interface Instance {
  root: T.Group;
  recipe: Asset;
  dispose(): void;
  capture(o: T.Object3D): void;
}
export interface BuildContext<P> {
  T: typeof T;
  p: P;
  rng: RNG;
  geom: GeometryTools;
  mesh(
    name: string,
    g: T.BufferGeometry,
    m: T.Material | T.Material[],
    x?: number,
    y?: number,
    z?: number,
  ): T.Mesh;
  surface(slot: string, base: MaterialPatch, shade?: number): T.MeshStandardMaterial;
  material(color: string, flat?: boolean, grain?: boolean): T.MeshStandardMaterial;
}
export type Field = [string, string] | [string, number, number, number, number];
export interface Generator<P> {
  title: string;
  tag: string;
  revision?: number;
  random?: boolean;
  fields: {
    [K in keyof P]: P[K] extends number
      ? [string, number, number, number, number]
      : [string, string];
  };
  build(context: BuildContext<P>): void;
}

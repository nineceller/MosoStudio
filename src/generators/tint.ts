import type * as Three from 'three';
export const tint = (T: typeof Three, c: string, k: number) =>
  '#' + new T.Color(c).multiplyScalar(k).getHexString();

/**
 * rng.ts - Seedable PRNG (xorshift32 variant)
 * Extracted from Saltline prototype (il function)
 *
 * CRITICAL: All random numbers MUST come from this RNG, never Math.random()
 *
 * 两种派生方式：
 *   fork()      与原型一致：从主流取一个值作子种子（会推进主流）。原型里只有 level 这样用，
 *               主流的消耗顺序决定关卡布局，必须与原型完全一致。
 *   fork(name)  按名称派生：子种子 = hash(seed, name)，不推进主流。用于替换原型里的 Math.random
 *               （render 雷电方向、audio 抖动、nav.randomPoint 等），这样新增的确定性随机不会改变
 *               原型中其他消费者看到的主流序列。
 */

/** FNV-1a 32 位，用于名称派生 */
function hashName(seed: number, name: string) {
  let h = (2166136261 ^ (seed >>> 0)) >>> 0;
  for (let i = 0; i < name.length; i++) {
    h ^= name.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export interface RNG {
  (): number;
  seed: number;
  range(min: number, max: number): number;
  int(min: number, max: number): number;
  pick<T>(arr: readonly T[]): T | undefined;
  sign(): -1 | 1;
  fork(name?: string | number): RNG;
}

export function createRNG(seed = 1337): RNG {
  const seed0 = seed >>> 0;
  let state = seed0;

  const next: RNG = () => {
    state |= 0;
    state = (state + 1831565813) | 0;
    let n = Math.imul(state ^ (state >>> 15), 1 | state);
    n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n;
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };

  next.seed = seed0;
  next.range = (min, max) => min + (max - min) * next();
  next.int = (min, max) => Math.floor(min + (max - min + 1) * next());
  next.pick = (arr) => arr[Math.floor(next() * arr.length)];
  next.sign = () => (next() < 0.5 ? -1 : 1);
  next.fork = (name) =>
    name === undefined
      ? createRNG(Math.floor(next() * 4294967296))
      : createRNG(hashName(seed0, String(name)));

  return next;
}

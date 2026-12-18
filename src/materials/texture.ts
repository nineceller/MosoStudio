import type * as Three from 'three';
import type { PBR } from './schema.ts';
import { createRNG } from '../rng.ts';
export function texture(T: typeof Three, p: PBR) {
  const n = 128,
    data = new Uint8Array(n * n * 4),
    rng = createRNG(p.textureSeed).fork(p.pattern),
    tau = 2 * Math.PI,
    phase = rng() * tau;
  const grid = Array.from({ length: 256 }, () => rng());
  function noise(x: number, y: number, k: number) {
    const u = x * k,
      v = y * k,
      i = Math.floor(u),
      j = Math.floor(v),
      f = u - i,
      g = v - j;
    const at = (a: number, b: number) => grid[((a + k) % k) + 16 * ((b + k) % k)];
    return (
      (1 - g) * ((1 - f) * at(i, j) + f * at(i + 1, j)) +
      g * ((1 - f) * at(i, j + 1) + f * at(i + 1, j + 1))
    );
  }
  for (let j = 0; j < n; j++) {
    const line = rng();
    for (let i = 0; i < n; i++) {
      const x = i / n,
        y = j / n,
        a = noise(x, y, 4),
        b = noise(x, y, 16),
        r = rng();
      let h = 0;
      switch (p.pattern) {
        case 'wood':
          h =
            0.25 +
            0.19 * Math.sin(10 * tau * x + 7 * a + phase + Math.sin(tau * y)) +
            0.18 * b +
            0.1 * r;
          break;
        case 'rock':
          h = 0.36 * a + 0.36 * b + 0.22 * r + 0.2 * (Math.abs(b - 0.5) < 0.055 ? 1 : 0);
          break;
        case 'leather':
          h = 0.2 * a + 0.34 * r + 0.36 * Math.pow(1 - Math.abs(2 * b - 1), 4);
          break;
        case 'fabric':
          h =
            0.4 +
            0.24 * Math.cos(tau * 32 * (i % 8 < 4 === j % 8 < 4 ? x : y)) +
            0.16 * r +
            0.12 * a;
          break;
        case 'metal':
          h = 0.55 * line + 0.17 * r + 0.15 * b + 0.1 * Math.sin(2 * tau * y + phase);
          break;
      }
      const c = Math.round(255 * (1 - p.strength * Math.min(1, h)));
      data.set([c, c, c, 255], 4 * (j * n + i));
    }
  }
  const t = new T.DataTexture(data, n, n);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.setScalar(p.textureScale);
  t.generateMipmaps = true;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}
export function project(T: typeof Three, g: Three.BufferGeometry) {
  if (g.hasAttribute('uv')) return;
  const pos = g.getAttribute('position');
  g.computeBoundingBox();
  const box = g.boundingBox!,
    size = box.getSize(new T.Vector3()),
    span = Math.max(size.x, size.y, size.z, 1e-8),
    uv = [];
  for (let i = 0; i < pos.count; i++) {
    const v = new T.Vector3().fromBufferAttribute(pos, i).sub(box.min).divideScalar(span);
    uv.push(v.x + 0.51 * v.z, v.y + 0.37 * v.z);
  }
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
}

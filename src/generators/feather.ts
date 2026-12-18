import type { Generator, Params } from '../types.ts';

import { closed } from '../surface.ts';
const { sin, cos, PI } = Math;
export const feather: Generator<Params['feather']> = {
  title: '风翎',
  tag: '有机曲面',
  fields: {
    length: ['长度 / m', 0.86, 0.25, 2, 0.01],
    width: ['羽幅 / m', 0.24, 0.06, 0.46, 0.01],
    curve: ['弯曲', 0.19, -0.5, 0.5, 0.01],
    twist: ['扭转 / °', 22, -80, 80, 1],
    color: ['羽色', '#3564aa'],
    stripe: ['斜纹', '#edc68a'],
  },
  build({ T, p, mesh, surface, geom }) {
    const pts = [],
      idx = [],
      bands = [],
      shaft = [],
      n = 40;
    for (let j = 0; j <= n; j++) {
      const t = j / n,
        angle = (t * p.twist * PI) / 180,
        x = p.curve * t * t * p.length,
        y = t * p.length,
        z = 0.08 * p.length * sin(t * PI);
      shaft.push(new T.Vector3(x, y, z));
      for (const [u, d] of [
        [-1, 0],
        [0, 0.11],
        [1, 0],
        [0, -0.06],
      ]) {
        const w =
          p.width *
          (0.012 + 0.51 * Math.pow(sin(PI * t), 0.71)) *
          (j === 13 || j === 28 ? 0.83 : 1);
        pts.push(
          new T.Vector3(
            x + w * (u * cos(angle) - d * sin(angle)),
            y,
            z + w * (u * sin(angle) + d * cos(angle)),
          ),
        );
      }
      if (j)
        for (let i = 0; i < 4; i++) {
          const a = (j - 1) * 4 + i,
            b = (j - 1) * 4 + ((i + 1) % 4);
          idx.push(a, b, b + 4, a, b + 4, a + 4);
          bands.push([10, 11, 29, 30].includes(j + (i % 2)) ? 2 : i === 0 || i === 3 ? 0 : 1);
        }
    }
    const k = 4 * n;
    idx.push(0, 2, 1, 0, 3, 2, k, k + 1, k + 2, k, k + 2, k + 3);
    const g = closed(T, pts, idx);
    bands.forEach((m, i) => g.addGroup(6 * i, 6, m));
    g.addGroup(idx.length - 12, 12, 1);
    mesh('羽面', g, [
      surface('vane', { color: p.color }),
      surface('vane', { color: p.color }, 0.36),
      surface('stripe', { color: p.stripe }),
    ]);
    shaft.unshift(new T.Vector3(0, -p.length * 0.14, 0));
    mesh(
      '羽轴',
      geom.tubeGeometry(shaft, 0.006 * p.length, 8),
      surface('shaft', { color: p.stripe }),
    );
  },
};

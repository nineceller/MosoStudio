import type { Generator, Params } from '../types.ts';
import { curvedPanel } from '../surface.ts';
const { sin, cos, PI } = Math;
export const mask: Generator<Params['mask']> = {
  title: '漆木面',
  tag: '镂空曲面',
  fields: {
    bend: ['曲率', 0.88, 0.1, 1.8, 0.01],
    eye: ['眼孔半宽 / m', 0.085, 0.045, 0.11, 0.001],
    depth: ['板厚 / m', 0.036, 0.015, 0.08, 0.001],
    wood: ['漆色', '#af4935'],
    trim: ['镶边', '#e1ae59'],
  },
  build({ T, p, mesh, surface }) {
    const shape = [
      [0, 0.77],
      [0.23, 0.72],
      [0.32, 0.58],
      [0.29, 0.21],
      [0.12, 0],
      [0.05, 0.03],
      [0, 0.11],
      [-0.05, 0.03],
      [-0.12, 0],
      [-0.29, 0.21],
      [-0.32, 0.58],
      [-0.23, 0.72],
    ];
    const holes = [-1, 1].map((s) =>
      Array.from({ length: 24 }, (_, i) => {
        const a = (i * PI) / 12;
        return [s * (0.142 + p.eye * cos(a)), 0.387 + 0.051 * sin(a) + 0.024 * cos(a)];
      }),
    );
    const g = curvedPanel(T, shape, holes, p.depth, p.bend);
    mesh('弧面木壳', g, [
      surface('shell', { color: p.wood, grain: true }),
      surface('edge', { color: '#54261f' }),
    ]);
    const gold = surface('trim', { color: p.trim, flatShading: true });
    for (const i of [-1, 1])
      for (const y of [0.235, 0.555])
        mesh(
          '铆钉',
          new T.DodecahedronGeometry(0.019),
          gold,
          0.243 * i,
          y,
          p.depth - p.bend * 0.243 ** 2,
        );
    mesh('额徽', new T.OctahedronGeometry(1), gold, 0, 0.596, p.depth).scale.set(
      0.086,
      0.134,
      0.027,
    );
  },
};

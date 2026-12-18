import type { Generator, Params } from '../types.ts';
export const basics: Generator<Params['basics']> = {
  title: '几何组',
  tag: '基础体',
  fields: {
    size: ['基准 / m', 1, 0.25, 3, 0.05],
    radius: ['圆角比例', 0.13, 0.02, 0.35, 0.01],
    tone: ['颜色', '#bc7844'],
  },
  build({ T, p, geom, mesh, surface }) {
    const s = p.size,
      m = surface('body', { color: p.tone });
    mesh('柔角方块', geom.roundedBoxGeometry(s, s, s, p.radius * s), m, -1.28 * s);
    mesh('圆柱', geom.cylinderGeometry(0.38 * s, 0.48 * s, s), m);
    mesh(
      '弧管',
      geom.tubeGeometry(
        [
          [-0.4, -0.5],
          [-0.3, 0.36],
          [0.3, 0.36],
          [0.4, -0.5],
        ].map(([x, y]) => new T.Vector3(x * s, y * s, 0)),
        0.105 * s,
        16,
      ),
      m,
      1.28 * s,
    );
  },
};

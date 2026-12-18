import type { Generator, Params } from '../types.ts';

const { sin, cos } = Math;
export const rock: Generator<Params['rock']> = {
  title: '玄岩',
  tag: '地貌',
  random: true,
  fields: {
    width: ['横向 / m', 2, 0.3, 6, 0.1],
    height: ['高度 / m', 1.36, 0.2, 4, 0.02],
    rough: ['破碎度', 0.44, 0, 1, 0.01],
    detail: ['细分', 1, 0, 4, 1],
    tone: ['岩色', '#78818c'],
  },
  build({ T, p, mesh, surface, rng }) {
    const g = new T.IcosahedronGeometry(1, p.detail),
      a = g.attributes.position,
      f = rng() * 6;
    for (let i = 0; i < a.count; i++) {
      const x = a.getX(i),
        y = a.getY(i),
        z = a.getZ(i),
        k = 1 + p.rough * (0.17 * sin(5 * x + f) * cos(6 * z) + 0.12 * sin(7 * y + z + f));
      a.setXYZ(i, x * k + 0.16 * y, Math.max(-0.53, Math.min(y * k, 0.8 + 0.19 * x)), z * k);
    }
    g.computeBoundingBox();
    const size = g.boundingBox!.getSize(new T.Vector3());
    g.scale(p.width / size.x, p.height / size.y, (p.width * 0.83) / size.z);
    g.computeVertexNormals();
    g.clearGroups();
    const mats = [0.48, 0.68, 0.88, 1.12, 1.35].map((k) =>
      surface('stone', { color: p.tone, flatShading: true }, k),
    );
    for (let i = 0; i < a.count; i += 3)
      g.addGroup(i, 3, Math.min(4, Math.max(0, Math.floor(2.5 + 2 * g.attributes.normal.getY(i)))));
    mesh('岩体', g, mats);
  },
};

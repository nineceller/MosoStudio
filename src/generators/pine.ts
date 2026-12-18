import type { Generator, Params } from '../types.ts';
import type { Vector3 } from 'three';

const { sin, cos, PI } = Math;
export const pine: Generator<Params['pine']> = {
  title: '山松',
  tag: '植被',
  random: true,
  fields: {
    height: ['树高 / m', 6, 2, 15, 0.1],
    width: ['冠幅 / m', 3.6, 1, 7, 0.1],
    layers: ['枝层', 6, 3, 10, 1],
    density: ['每层枝数', 8, 5, 12, 1],
    leaf: ['针叶', '#39846a'],
    wood: ['树皮', '#854931'],
  },
  build({ T, p, geom, mesh, surface, rng }) {
    const h = p.height,
      r = p.width / 2,
      bark = surface('bark', { color: p.wood, flatShading: true, grain: true }),
      v = (...a: [number, number, number]) => new T.Vector3(...a);
    function branch(name: string, a: Vector3, b: Vector3, rad: number) {
      const m = mesh(name, geom.cylinderGeometry(rad * 0.16, rad, a.distanceTo(b), 7), bark);
      m.position.lerpVectors(a, b, 0.5);
      m.quaternion.setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize());
      return m;
    }
    branch('主干', v(0, 0, 0), v(0, h * 0.94, 0), h * 0.033);
    for (let i = 0; i < 7; i++)
      branch(
        '根须',
        v(0, h * 0.078, 0),
        v(h * 0.075 * sin(i * 0.9), 0.007 * h, h * 0.075 * cos(i * 0.9)),
        h * 0.021,
      );
    const crown = new T.DodecahedronGeometry(1);
    for (let j = 0; j < p.layers; j++) {
      const rand = rng.fork('layer' + j),
        t = j / p.layers,
        y = h * (0.28 + 0.59 * t),
        w = r * (1 - 0.79 * t),
        phase = rand() * 6;
      for (let i = 0; i < p.density; i++) {
        const angle = phase + ((i + rand() * 0.32) * 2 * PI) / p.density,
          len = w * (0.76 + 0.24 * rand()),
          x = sin(angle) * len,
          z = cos(angle) * len,
          dy = h * (rand() - 0.7) * 0.058;
        branch(
          '侧枝',
          v(0, y, 0),
          v(x * 0.84, y + dy, z * 0.84),
          h * 0.009 * (1 - 0.55 * t),
        ).userData.partId = `branch:${j}:${i}`;
        const tuft = mesh(
          '针叶簇',
          crown,
          surface(
            'needles',
            { color: p.leaf, flatShading: true },
            0.52 + t * 0.83 + Math.floor(rand() * 3) * 0.12,
          ),
          x * 0.58,
          y + dy + h * 0.03,
          z * 0.58,
        );
        tuft.userData.partId = `tuft:${j}:${i}`;
        tuft.scale.set(w * 0.34, h * 0.076, len * 0.56);
        tuft.rotation.set(0.22, angle, rand() * 0.28, 'YXZ');
      }
    }
    mesh(
      '树梢',
      new T.ConeGeometry(r * 0.24, h * 0.25, 8),
      surface('needles', { color: p.leaf, flatShading: true }, 1.4),
      0,
      h * 0.875,
      0,
    );
  },
};

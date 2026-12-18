import { closed, curvedPanel } from './surface.ts';
import type { Generator, ModelId, Params } from './types.ts';
import type { Vector3 } from 'three';
const { sin, cos, PI } = Math;
import type * as Three from 'three';
const tint = (T: typeof Three, c: string, k: number) =>
  '#' + new T.Color(c).multiplyScalar(k).getHexString();
export const models: { [K in ModelId]: Generator<Params[K]> } = {
  pine: {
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
    build({ T, p, geom, mesh, material, rng }) {
      const h = p.height,
        r = p.width / 2,
        bark = material(p.wood, true, true),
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
            material(tint(T, p.leaf, 0.52 + t * 0.83 + Math.floor(rand() * 3) * 0.12), true),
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
        material(tint(T, p.leaf, 1.4), true),
        0,
        h * 0.875,
        0,
      );
    },
  },
  rock: {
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
    build({ T, p, mesh, material, rng }) {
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
      const mats = [0.48, 0.68, 0.88, 1.12, 1.35].map((k) => material(tint(T, p.tone, k), true));
      for (let i = 0; i < a.count; i += 3)
        g.addGroup(
          i,
          3,
          Math.min(4, Math.max(0, Math.floor(2.5 + 2 * g.attributes.normal.getY(i)))),
        );
      mesh('岩体', g, mats);
    },
  },
  feather: {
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
    build({ T, p, mesh, material, geom }) {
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
      mesh(
        '羽面',
        g,
        [p.color, tint(T, p.color, 0.36), p.stripe].map((c) => material(c)),
      );
      shaft.unshift(new T.Vector3(0, -p.length * 0.14, 0));
      mesh('羽轴', geom.tubeGeometry(shaft, 0.006 * p.length, 8), material(p.stripe));
    },
  },
  mask: {
    title: '漆木面',
    tag: '镂空曲面',
    fields: {
      bend: ['曲率', 0.88, 0.1, 1.8, 0.01],
      eye: ['眼孔半宽 / m', 0.085, 0.045, 0.11, 0.001],
      depth: ['板厚 / m', 0.036, 0.015, 0.08, 0.001],
      wood: ['漆色', '#af4935'],
      trim: ['镶边', '#e1ae59'],
    },
    build({ T, p, mesh, material }) {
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
      mesh('弧面木壳', g, [material(p.wood, false, true), material('#54261f')]);
      const gold = material(p.trim, true);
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
  },
  basics: {
    title: '几何组',
    tag: '基础体',
    fields: {
      size: ['基准 / m', 1, 0.25, 3, 0.05],
      radius: ['圆角比例', 0.13, 0.02, 0.35, 0.01],
      tone: ['颜色', '#bc7844'],
    },
    build({ T, p, geom, mesh, material }) {
      const s = p.size,
        m = material(p.tone);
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
  },
};

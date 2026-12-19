import type { Generator } from '../types.ts';
import { figure } from './figure.ts';
export type Animal = { height: number; width: number; coat: string; mark: string };
export const animalSlots = ['coat', 'mark', 'detail', 'accent'] as const;
const specs = {
  cat: ['橘猫', 0.36, '#de8837', '#fff1d6'],
  dog: ['小狗', 0.52, '#bd713a', '#ffe8c7'],
  rabbit: ['白兔', 0.34, '#fff6ec', '#eda7a2'],
  horse: ['马', 1.86, '#945037', '#392830'],
  cow: ['奶牛', 1.49, '#f6ecda', '#3d3537'],
  sheep: ['绵羊', 0.86, '#fff1d7', '#584338'],
  pig: ['小猪', 0.61, '#ee9c97', '#bf6564'],
  fox: ['赤狐', 0.57, '#cb5427', '#fff2d6'],
  deer: ['梅花鹿', 1.58, '#ba6634', '#ffedcc'],
  bear: ['棕熊', 1.27, '#714634', '#c59060'],
  chicken: ['公鸡', 0.52, '#b74b28', '#225354'],
  duck: ['黄鸭', 0.37, '#f3c242', '#fff1ae'],
} as const;
type Species = keyof typeof specs;
function animal(id: Species): Generator<Animal> {
  const [title, height, coat, mark] = specs[id];
  return {
    title,
    tag: '动物',
    fields: {
      height: ['总高 / m', height, 0.15, 2.5, 0.01],
      width: ['体宽', 1, 0.75, 1.35, 0.01],
      coat: ['主色', coat],
      mark: ['花色', mark],
    },
    build(ctx) {
      const { p, surface } = ctx,
        { oval: o, line: l, taper: t, finish } = figure(ctx, p.width, p.height);
      const duck = id === 'duck',
        bird = duck || id === 'chicken',
        horse = id === 'horse',
        deer = id === 'deer',
        cow = id === 'cow',
        pig = id === 'pig',
        sheep = id === 'sheep',
        bear = id === 'bear',
        cat = id === 'cat',
        fox = id === 'fox',
        dog = id === 'dog',
        rabbit = id === 'rabbit',
        tall = horse || deer,
        hoof = tall || cow || sheep || pig;
      const fur = surface('coat', { color: p.coat }),
        patch = surface('mark', { color: p.mark }),
        ink = surface('detail', { color: '#281f25', roughness: 0.4 }),
        accent = surface('accent', {
          color: bird
            ? '#ee8022'
            : cow || rabbit || pig || cat
              ? '#f38f90'
              : dog
                ? '#ba3f37'
                : deer
                  ? '#67402a'
                  : '#fff1ce',
        });
      const eye = (s: number, x: number, y: number, z: number) => {
        o('眼睛', ink, [s * x, y, z], [0.046, 0.061, 0.043]);
        o(
          '眼神光',
          surface('accent', { color: '#fff9e9' }),
          [s * x - 0.012, y + 0.023, z + 0.035],
          [0.013, 0.014, 0.012],
        );
      };
      if (bird) {
        const y = duck ? 0.94 : 1.12;
        o('躯干', fur, [0, 0.49, 0], [0.41, 0.354, 0.565], 0, 0.14);
        o('颈部', fur, [0, 0.79, 0.28], [0.257, 0.36, 0.255], 0, 0.26);
        o('头部', fur, [0, y, 0.391], [0.315, 0.304, 0.302]);
        for (const s of [-1, 1]) {
          o('翅膀', duck ? patch : fur, [s * 0.332, 0.531, -0.056], [0.126, 0.211, 0.391], 0, 0.26);
          eye(s, 0.187, y + 0.04, 0.619);
          t('小腿', accent, [s * 0.158, 0.173, 0], 0.049, 0.041, 0.302);
          if (duck) o('蹼足', accent, [s * 0.158, 0.049, 0.086], [0.148, 0.05, 0.206]);
          else
            for (const k of [-1, 0, 1])
              l(
                '脚趾',
                accent,
                0.027,
                [s * 0.158, 0.052, 0],
                [s * 0.158 + k * 0.052, 0.038, 0.087],
                [s * 0.158 + k * 0.11, 0.026, 0.195],
              );
        }
        if (duck) {
          o('扁喙', accent, [0, y - 0.062, 0.732], [0.193, 0.065, 0.196]);
          o('尾羽', patch, [0, 0.642, -0.455], [0.178, 0.096, 0.223], 0, 0.49);
        } else {
          const red = surface('accent', { color: '#d6352b' });
          for (let i = -1; i <= 1; i++) {
            o(
              '鸡冠',
              red,
              [0, 1.407, 0.37 + i * 0.124],
              [0.064, 0.131 - 0.037 * Math.abs(i), 0.09],
            );
            o(
              '尾羽',
              patch,
              [i * 0.105, 0.825, -0.529],
              [0.092, 0.376, 0.119],
              i * 0.27,
              -0.68 + i * 0.17,
            );
          }
          o('肉垂', red, [0, 1, 0.673], [0.072, 0.119, 0.057]);
          o('尖喙', accent, [0, 1.116, 0.719], [0.098, 0.074, 0.139]);
        }
        finish();
        return;
      }
      const long = tall || cow,
        len = long ? 0.817 : rabbit ? 0.463 : bear ? 0.675 : 0.585,
        wide = bear ? 0.432 : pig || cow ? 0.39 : 0.326,
        belly = bear ? 0.432 : long ? 0.386 : 0.335,
        y = tall ? 1.016 : cow ? 0.822 : bear ? 0.693 : rabbit ? 0.436 : 0.54;
      const headY = y + (tall ? 0.644 : cow ? 0.235 : bear ? 0.254 : 0.289),
        headZ = len + (tall ? 0.139 : 0.048),
        face = long ? 0.32 : 0.367,
        base = sheep ? patch : fur;
      o('躯干', fur, [0, y, 0], [wide, belly, len]);
      o('胸口', base, [0, y + 0.104, len * 0.642], [wide * 0.884, belly, len * 0.468]);
      if (tall) {
        o('长颈', fur, [0, y + 0.344, len * 0.766], [0.224, 0.554, 0.242], 0, 0.484);
        if (horse)
          for (let j = 0; j < 6; j++)
            o(
              '鬃毛',
              patch,
              [0, y + 0.189 + 0.1 * j, 0.32 + 0.052 * j],
              [0.102, 0.17, 0.121],
              0,
              0.46,
            );
      }
      o('头部', base, [0, headY, headZ], [face, face * 0.94, face * 0.925]);
      for (const s of [-1, 1]) {
        for (const f of [-1, 1]) {
          const x = s * wide * 0.584,
            z = f * len * 0.548,
            h = y - 0.057,
            r = bear ? 0.154 : long ? 0.099 : 0.108;
          o(
            '腿根',
            base,
            [x, y - 0.115, z],
            [r * 1.25, belly * 0.86, r * (rabbit && f < 0 ? 2 : 1.43)],
          );
          t('小腿', base, [x, h / 2 + 0.038, z], r, r * 0.81, h, 1.1);
          o(
            hoof ? '蹄' : '脚掌',
            hoof ? ink : cat || fox || dog ? patch : base,
            [x, 0.082, z + 0.043],
            [r * 1.05, 0.083, r * (rabbit ? 1.79 : 1.35)],
          );
        }
        eye(s, face * 0.489, headY + 0.042, headZ + face * 0.793);
        const ex = s * face * 0.708;
        if (cat || fox || pig) {
          const h = fox ? 0.345 : 0.264;
          t('尖耳', fur, [ex, headY + 0.297, headZ - 0.02], 0.016, 0.158, h, 0.68, -s * 0.289);
          t(
            '耳心',
            pig ? patch : accent,
            [ex, headY + 0.299, headZ + 0.035],
            0.009,
            0.096,
            h * 0.709,
            0.61,
            -s * 0.289,
          );
        } else if (rabbit) {
          o(
            '长耳',
            fur,
            [s * 0.17, headY + 0.496, headZ - 0.046],
            [0.115, 0.384, 0.106],
            -s * 0.213,
            -0.14,
          );
          o(
            '耳心',
            patch,
            [s * 0.17, headY + 0.511, headZ + 0.032],
            [0.067, 0.277, 0.041],
            -s * 0.213,
            -0.14,
          );
        } else if (bear) {
          o('圆耳', fur, [ex, headY + 0.246, headZ], [0.154, 0.154, 0.079]);
          o('耳心', patch, [ex, headY + 0.246, headZ + 0.065], [0.089, 0.089, 0.03]);
        } else if (dog)
          o(
            '垂耳',
            surface('coat', { color: p.coat }, 0.48),
            [s * 0.32, headY + 0.048, headZ],
            [0.127, 0.278, 0.184],
            s * 0.24,
          );
        else {
          o(
            '耳朵',
            horse ? fur : base,
            [s * (horse ? 0.163 : 0.338), headY + (horse ? 0.28 : 0.125), headZ - 0.024],
            [0.086, horse ? 0.188 : 0.144, 0.088],
            s * (horse ? -0.23 : sheep ? 1.14 : -1.12),
          );
          if (cow)
            l(
              '牛角',
              surface('accent', { color: '#f2d49a' }),
              0.043,
              [s * 0.176, headY + 0.209, headZ],
              [s * 0.293, headY + 0.288, headZ],
              [s * 0.369, headY + 0.408, headZ],
            );
          if (deer) {
            l(
              '鹿角',
              accent,
              0.033,
              [s * 0.146, headY + 0.209, headZ - 0.05],
              [s * 0.262, headY + 0.434, headZ - 0.113],
              [s * 0.311, headY + 0.694, headZ - 0.18],
            );
            for (let j = 0; j < 2; j++)
              l(
                '角枝',
                accent,
                0.024,
                [s * (0.24 + j * 0.047), headY + 0.411 + j * 0.123, headZ - 0.113],
                [s * (0.398 - j * 0.23), headY + 0.492 + j * 0.109, headZ - 0.099],
                [s * (0.45 - j * 0.31), headY + 0.597 + j * 0.094, headZ - 0.093],
              );
            for (let j = 0; j < 6; j++) {
              const a = (j - 2.5) * 0.18,
                b = 0.38 + (j % 2) * 0.175;
              o(
                '鹿斑',
                patch,
                [s * wide * Math.sqrt(1 - a * a - b * b), y + belly * b, len * a],
                [0.024, 0.041, 0.046],
              );
            }
          }
          if (cow)
            for (let j = 0; j < 3; j++)
              o(
                '斑块',
                patch,
                [s * (j === 1 ? 0.311 : 0.282), y + 0.077 + (j % 2) * 0.077, (j - 1) * 0.36],
                [0.091, 0.164, 0.18],
                s * 0.32,
              );
        }
        if (cat)
          for (let j = -1; j <= 1; j++)
            l(
              '胡须',
              ink,
              0.006,
              [s * 0.149, headY - 0.114 + j * 0.02, headZ + 0.324],
              [s * 0.31, headY - 0.112 + j * 0.04, headZ + 0.338],
              [s * 0.464, headY - 0.114 + j * 0.067, headZ + 0.318],
            );
        if (fox || cat || rabbit)
          o(
            '面颊',
            rabbit ? fur : patch,
            [s * 0.098, headY - 0.111, headZ + 0.283],
            [fox ? 0.179 : 0.122, 0.101, 0.089],
          );
      }
      if (cow || pig) {
        const dz = headZ + 0.308;
        o('鼻盘', accent, [0, headY - 0.098, dz], [cow ? 0.251 : 0.19, 0.139, 0.109]);
        for (const s of [-1, 1])
          o('鼻孔', ink, [s * 0.084, headY - 0.094, dz + 0.099], [0.028, 0.044, 0.014]);
      } else {
        const snout = horse ? 0.272 : fox || dog || deer ? 0.191 : 0.12;
        o(
          '口鼻',
          sheep ? patch : rabbit ? fur : horse ? fur : patch,
          [0, headY - (horse ? 0.183 : 0.105), headZ + 0.271],
          [horse ? 0.18 : 0.156, horse ? 0.176 : 0.116, snout],
          0,
          horse ? 0.461 : 0,
        );
        o(
          '鼻头',
          rabbit ? accent : ink,
          [0, headY - (horse ? 0.225 : 0.069), headZ + 0.261 + snout],
          [horse ? 0.125 : 0.072, 0.049, 0.045],
        );
      }
      if (sheep) {
        for (let j = 0; j < 11; j++)
          for (let i = -2; i <= 2; i++) {
            const a = (j * Math.PI * 2) / 11,
              b = Math.cos(i * 0.47);
            o(
              '羊毛',
              fur,
              [0.299 * b * Math.sin(a), y + 0.303 * b * Math.cos(a), 0.57 * Math.sin(i * 0.47)],
              [0.132, 0.14, 0.146],
            );
          }
        for (let i = -1; i <= 1; i++)
          o('额毛', fur, [i * 0.128, headY + 0.247, headZ + 0.099], [0.136, 0.134, 0.144]);
      }
      if (dog) t('项圈', accent, [0, y + 0.071, headZ - 0.082], 0.318, 0.313, 0.078, 1);
      if (cat)
        for (let i = -1; i <= 1; i++)
          o(
            '额纹',
            surface('coat', { color: p.coat }, 0.47),
            [i * 0.083, headY + 0.209, headZ + 0.247],
            [0.029, 0.102, 0.026],
            -i * 0.16,
            -0.65,
          );
      if (pig) {
        const points: [number, number, number][] = [];
        for (let i = 0; i < 19; i++)
          points.push([
            0.091 * Math.sin(i * 0.48),
            y + 0.113 - 0.081 * Math.cos(i * 0.48),
            -len - i * 0.009,
          ]);
        l('卷尾', patch, 0.024, ...points);
      } else if (horse || cow) {
        l(
          '长尾',
          patch,
          0.058,
          [0, y + 0.144, -len * 0.9],
          [0, y - 0.026, -len - 0.093],
          [0.09, y - 0.523, -len - 0.136],
        );
        o('尾穗', patch, [0.09, y - 0.53, -len - 0.135], [horse ? 0.128 : 0.078, 0.222, 0.091]);
      } else if (fox) {
        o('蓬尾', fur, [0.037, y + 0.169, -len - 0.243], [0.197, 0.211, 0.47], 0, 0.46);
        o('白尾尖', patch, [0.037, y + 0.346, -len - 0.592], [0.131, 0.138, 0.219], 0, 0.46);
      } else if (cat || dog) {
        l(
          '翘尾',
          fur,
          0.063,
          [0, y, -len * 0.812],
          [0.082, y + 0.129, -len - 0.18],
          [0.152, y + 0.476, -len - 0.174],
          [0.239, y + 0.55, -len - 0.102],
        );
        o('尾尖', patch, [0.239, y + 0.55, -len - 0.102], [0.077, 0.081, 0.079]);
      } else o('短尾', rabbit ? fur : patch, [0, y + 0.062, -len], [0.124, 0.124, 0.126]);
      finish();
    },
  };
}
export const animals = {
  cat: animal('cat'),
  dog: animal('dog'),
  rabbit: animal('rabbit'),
  horse: animal('horse'),
  cow: animal('cow'),
  sheep: animal('sheep'),
  pig: animal('pig'),
  fox: animal('fox'),
  deer: animal('deer'),
  bear: animal('bear'),
  chicken: animal('chicken'),
  duck: animal('duck'),
};

import type { Generator } from '../types.ts';
import { figure } from './figure.ts';
export type Human = {
  height: number;
  width: number;
  skin: string;
  hair: string;
  coat: string;
  pants: string;
};
export const personSlots = [
  'skin',
  'hair',
  'coat',
  'pants',
  'leather',
  'detail',
  'ivory',
  'accent',
] as const;
type Age = 'adult' | 'child' | 'senior';
function person(
  title: string,
  age: Age,
  female: boolean,
  height: number,
  coat: string,
  pants: string,
): Generator<Human> {
  const kid = age === 'child',
    old = age === 'senior';
  return {
    title,
    tag: '人物',
    fields: {
      height: ['总高 / m', height, 0.8, 2.2, 0.01],
      width: ['体宽', 1, 0.8, 1.25, 0.01],
      skin: ['肤色', kid ? '#ffcb9d' : '#eab085'],
      hair: ['发色', old ? '#dedbd0' : female ? '#4c302c' : '#392924'],
      coat: ['上装', coat],
      pants: ['下装', pants],
    },
    build(ctx) {
      const { T, p, surface } = ctx,
        { oval: o, taper: t, line: l, add, finish } = figure(ctx, p.width, p.height);
      const skin = surface('skin', { color: p.skin }),
        hair = surface('hair', { color: p.hair }),
        shirt = surface('coat', { color: p.coat }),
        leg = surface('pants', { color: p.pants }),
        boot = surface('leather', { color: '#523739', roughness: 0.52 }),
        dark = surface('detail', { color: '#2a2028', roughness: 0.36 }),
        white = surface('ivory', { color: '#fff3d9' }),
        gold = surface('accent', { color: '#f3bb55', metalness: 0.35, roughness: 0.42 });
      const hip = kid ? 0.48 : old ? 0.7 : 0.86,
        shoulder = hip + (kid ? 0.49 : 0.66),
        head = shoulder + 0.49,
        z = old ? 0.13 : 0.035,
        wide = female ? 0.37 : 0.415;
      for (const s of [-1, 1]) {
        const x = 0.188 * s;
        t('裤腿', leg, [x, (hip + 0.16) / 2, 0], 0.171, 0.144, hip - 0.06, 1.1);
        o('鞋底', dark, [x, 0.048, 0.064], [0.174, 0.05, 0.253]);
        o('皮鞋', boot, [x, 0.127, 0.062], [0.172, 0.112, 0.242]);
        o('鞋面', kid ? white : boot, [x, 0.198, 0.123], [0.143, 0.043, 0.119]);
        const arm = wide + 0.076;
        o(
          '衣袖',
          shirt,
          [arm * s, shoulder - 0.19, 0.004],
          [0.137, kid ? 0.268 : 0.333, 0.153],
          s * 0.28,
        );
        const hand = shoulder - (kid ? 0.43 : 0.55);
        t('袖口', white, [(arm + 0.07) * s, hand + 0.091, 0.01], 0.119, 0.12, 0.085, 1, s * 0.24);
        o('手掌', skin, [(arm + 0.095) * s, hand, 0.019], [0.116, 0.138, 0.124]);
        o('拇指', skin, [(arm + 0.045) * s, hand + 0.017, 0.112], [0.062, 0.074, 0.059]);
      }
      const torso = shoulder - hip;
      t('衣身', shirt, [0, hip + torso * 0.44, 0], wide, 0.37, torso + 0.08, 0.72);
      o('肩线', shirt, [0, shoulder - 0.046, 0], [wide, 0.159, 0.298]);
      if (female) {
        t('裙摆', leg, [0, hip - 0.036, 0], 0.341, 0.455, kid ? 0.34 : 0.46, 0.78);
        t('裙边', white, [0, hip - (kid ? 0.19 : 0.244), 0], 0.446, 0.458, 0.04, 0.78);
      } else if (kid) {
        t('背带裤', leg, [0, hip + 0.061, 0], 0.381, 0.398, 0.228, 0.75);
        for (const s of [-1, 1])
          l(
            '肩带',
            leg,
            0.045,
            [s * 0.19, hip + 0.11, 0.245],
            [s * 0.22, shoulder, 0.251],
            [s * 0.23, shoulder + 0.096, 0],
            [s * 0.21, hip + 0.1, -0.24],
          );
      } else {
        t('下摆', boot, [0, hip - 0.035, 0], 0.378, 0.382, 0.092, 0.74);
        o('带扣', gold, [0, hip - 0.033, 0.281], [0.085, 0.054, 0.023]);
      }
      for (let i = 0; i < 3; i++)
        o(
          '纽扣',
          gold,
          [0, shoulder - 0.158 - i * torso * 0.23, wide * 0.72],
          [0.031, 0.031, 0.024],
        );
      t('颈部', skin, [0, shoulder + 0.1, z * 0.55], 0.179, 0.19, 0.29);
      for (const s of [-1, 1])
        o('翻领', white, [0.112 * s, shoulder - 0.018, 0.245], [0.148, 0.068, 0.058], s * 0.49);
      o('脸颊', skin, [0, head, z], [0.492, 0.455, 0.437]);
      o('后发', hair, [0, head + 0.097, z - 0.113], [0.52, 0.462, 0.414]);
      for (const s of [-1, 1]) {
        o('耳朵', skin, [s * 0.474, head - 0.04, z], [0.094, 0.115, 0.086]);
        o('眼睛', dark, [s * 0.182, head - 0.036, z + 0.403], [0.046, kid ? 0.075 : 0.061, 0.03]);
        o('眼神光', white, [s * 0.182 - 0.009, head - 0.012, z + 0.431], [0.013, 0.016, 0.009]);
        o(
          '眉毛',
          old ? hair : dark,
          [s * 0.19, head + 0.087, z + 0.401],
          [0.077, 0.019, 0.018],
          s * (old ? -0.16 : 0.07),
        );
        if (old) {
          add('镜框', boot, new T.TorusGeometry(0.124, 0.014, 8, 28), [
            s * 0.182,
            head - 0.045,
            z + 0.451,
          ]);
          l(
            '镜腿',
            boot,
            0.012,
            [s * 0.3, head - 0.04, z + 0.45],
            [s * 0.43, head - 0.017, z + 0.26],
            [s * 0.493, head + 0.018, z],
          );
        }
        if (!old || female)
          o('鬓发', hair, [s * 0.432, head + 0.14, z + 0.115], [0.092, 0.215, 0.146], s * 0.18);
      }
      if (old) o('镜桥', boot, [0, head - 0.027, z + 0.45], [0.066, 0.014, 0.014]);
      o('鼻尖', skin, [0, head - 0.111, z + 0.432], [0.066, 0.057, 0.056]);
      l(
        '微笑',
        boot,
        0.013,
        [-0.088, head - 0.19, z + 0.387],
        [0, head - 0.214, z + 0.391],
        [0.088, head - 0.19, z + 0.387],
      );
      if (!old || female) {
        o('发顶', hair, [0, head + 0.289, z - 0.012], [0.512, 0.267, 0.443]);
        for (let j = 0; j < 5; j++) {
          const x = (j - 2) * 0.16;
          o(
            '刘海',
            hair,
            [x, head + 0.295 + Math.abs(j - 1) * 0.017, z + 0.351 - x * x * 0.85],
            [0.116, 0.18, 0.083],
            female ? -0.58 : 0.59,
          );
        }
      }
      if (kid && !female) {
        o('棒球帽', shirt, [0, head + 0.397, z], [0.548, 0.277, 0.49]);
        o('帽檐', leg, [0, head + 0.307, z + 0.412], [0.47, 0.046, 0.287]);
        o('帽章', white, [0, head + 0.464, z + 0.478], [0.086, 0.087, 0.022]);
        o('帽扣', gold, [0, head + 0.672, z], [0.057, 0.037, 0.057]);
      }
      if (female && kid)
        for (const s of [-1, 1]) {
          o('丸子头', hair, [s * 0.44, head + 0.352, z - 0.086], [0.215, 0.222, 0.215]);
          o('发结', gold, [s * 0.412, head + 0.292, z + 0.105], [0.104, 0.069, 0.07], s * 0.37);
        }
      if (female && !kid) {
        o(
          '发髻',
          hair,
          [0, head + (old ? 0.448 : 0.047), z - (old ? 0.3 : 0.47)],
          [0.264, 0.231, 0.234],
        );
        if (!old) o('马尾', hair, [0, head - 0.268, z - 0.495], [0.225, 0.383, 0.166], 0, 0.18);
        else
          add(
            '发簪',
            gold,
            new T.CylinderGeometry(0.026, 0.026, 0.72, 10),
            [0, head + 0.47, z - 0.31],
            1.2,
          );
      }
      if (old && !female) {
        for (const s of [-1, 1]) {
          o('八字胡', hair, [s * 0.092, head - 0.166, z + 0.411], [0.115, 0.054, 0.045], -s * 0.28);
          o('鬓角', hair, [s * 0.441, head + 0.112, z + 0.096], [0.086, 0.157, 0.121]);
        }
        o('短须', hair, [0, head - 0.329, z + 0.237], [0.246, 0.159, 0.144]);
        const x = wide + 0.18;
        t('手杖', boot, [x, (shoulder - 0.55) / 2, 0.11], 0.038, 0.031, shoulder - 0.55);
        o('杖柄', gold, [x, shoulder - 0.55, 0.11], [0.065, 0.061, 0.142]);
      }
      finish();
    },
  };
}
export const people = {
  man: person('成年男性', 'adult', false, 1.78, '#29618a', '#344053'),
  woman: person('成年女性', 'adult', true, 1.65, '#c4513b', '#403956'),
  boy: person('男孩', 'child', false, 1.18, '#ed8a32', '#355983'),
  girl: person('女孩', 'child', true, 1.16, '#328e89', '#22585c'),
  grandpa: person('老年男性', 'senior', false, 1.69, '#627c58', '#51423c'),
  grandma: person('老年女性', 'senior', true, 1.59, '#8d557a', '#48354f'),
};

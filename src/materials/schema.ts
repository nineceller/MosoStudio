export interface PBR {
  color: string;
  roughness: number;
  metalness: number;
  opacity: number;
  emissive: string;
  emissiveIntensity: number;
  flatShading: boolean;
  grain: boolean;
  doubleSided: boolean;
}
export type MaterialPatch = Partial<PBR>;
export const slots = {
  pine: ['bark', 'needles'],
  rock: ['stone'],
  feather: ['vane', 'stripe', 'shaft'],
  mask: ['shell', 'edge', 'trim'],
  basics: ['body'],
  staticMesh: ['surface'],
} as const;
export type Slot<K extends keyof typeof slots> = (typeof slots)[K][number];
export const defaults: Readonly<PBR> = Object.freeze({
  color: '#ffffff',
  roughness: 0.8,
  metalness: 0,
  opacity: 1,
  emissive: '#000000',
  emissiveIntensity: 1,
  flatShading: false,
  grain: false,
  doubleSided: true,
});
function object(v: unknown): v is Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === null || Object.getPrototypeOf(proto) === null;
}
export function patch(input: unknown): MaterialPatch {
  if (!object(input)) throw Error('材质必须是对象');
  const out: MaterialPatch = {};
  for (const [key, v] of Object.entries(input)) {
    switch (key) {
      case 'color':
      case 'emissive':
        if (typeof v !== 'string' || !/^#[0-9a-f]{6}$/i.test(v))
          throw Error('材质颜色无效：' + key);
        out[key] = v.toLowerCase();
        break;
      case 'roughness':
      case 'metalness':
      case 'opacity':
      case 'emissiveIntensity':
        if (
          typeof v !== 'number' ||
          !Number.isFinite(v) ||
          v < 0 ||
          v > (key === 'emissiveIntensity' ? 100 : 1)
        )
          throw Error('材质数值越界：' + key);
        out[key] = v;
        break;
      case 'grain':
      case 'flatShading':
      case 'doubleSided':
        if (typeof v !== 'boolean') throw Error('材质开关无效：' + key);
        out[key] = v;
        break;
      default:
        throw Error('未知材质字段：' + key);
    }
  }
  return out;
}
export function overrides(id: keyof typeof slots, input: unknown) {
  if (!object(input) || !Object.hasOwn(slots, id)) throw Error('材质槽格式错误');
  const allowed: readonly string[] = slots[id];
  const out: Record<string, MaterialPatch> = {};
  for (const [key, value] of Object.entries(input)) {
    if (!allowed.includes(key)) throw Error('未知材质槽：' + key);
    out[key] = patch(value);
  }
  return out;
}

import type { Instance, MaterialPatch, PBR } from '../src/types.ts';
import type { Object3D } from 'three';
import { slots } from '../src/materials/schema.ts';
import { binding } from '../src/materials/index.ts';
import { $ } from './dom.ts';
import { control } from './controls.ts';
const names: Record<string, string> = {
  bark: '树皮',
  needles: '针叶',
  stone: '岩面',
  vane: '羽面',
  stripe: '斜纹',
  shaft: '羽轴',
  shell: '木壳',
  edge: '侧缘',
  trim: '饰件',
  body: '主体',
  surface: '静态表面',
};
const labels = {
  color: '基础色',
  roughness: '粗糙度',
  metalness: '金属度',
  opacity: '不透明度',
  emissive: '自发光',
  emissiveIntensity: '发光强度',
  flatShading: '平面着色',
  doubleSided: '双面',
  grain: '颗粒',
};
export function materialEditor(
  current: () => Instance,
  preview: (v: unknown) => void,
  remember: () => void,
) {
  const host = $('materials'),
    list = document.createElement('select'),
    panel = document.createElement('div'),
    reset = document.createElement('button');
  list.setAttribute('aria-label', '材质槽');
  reset.textContent = '恢复当前槽';
  host.append(list, panel, reset);
  function write(delta: MaterialPatch | null, replace = false) {
    const r = structuredClone(current().recipe),
      [index, slot] = list.value.split(':'),
      item = r.generator === 'assembly' ? r.items[+index] : r;
    const changes: Record<string, MaterialPatch> = { ...item.materials };
    if (delta) changes[slot] = { ...(replace ? {} : changes[slot]), ...delta };
    else delete changes[slot];
    if (Object.keys(changes).length) item.materials = changes;
    else delete item.materials;
    preview(r);
  }
  function value() {
    const { root, recipe } = current(),
      [i, slot] = list.value.split(':');
    let result: PBR | undefined;
    (recipe.generator === 'assembly' ? root.children[+i] : root).traverse((o) => {
      result ??= binding.get(o)?.find((b) => b.slot === slot)?.p;
    });
    return result;
  }
  function render() {
    panel.replaceChildren();
    const p = value();
    if (!p) return;
    for (const key of Object.keys(labels) as (keyof typeof labels)[])
      control(
        panel,
        key,
        labels[key],
        p[key],
        (v) => write({ [key]: v }),
        remember,
        key === 'emissiveIntensity' ? 100 : 1,
      );
  }
  function sync() {
    const prev = list.value,
      r = current().recipe;
    list.replaceChildren();
    (r.generator === 'assembly' ? r.items : [r]).forEach((item, i) => {
      for (const slot of slots[item.generator])
        list.add(
          new Option(
            (r.generator === 'assembly' ? `成员 ${i + 1} · ` : '') + names[slot],
            `${i}:${slot}`,
          ),
        );
    });
    list.value = prev;
    if (list.selectedIndex < 0) list.selectedIndex = 0;
    render();
  }
  function pick(o?: Object3D, face?: Object3D, index = 0) {
    if (!o) return;
    let slot = binding.get(face ?? o)?.[index]?.slot;
    if (!slot)
      o.traverse((child) => {
        slot ??= binding.get(child)?.[0]?.slot;
      });
    const a = current();
    if (slot) {
      list.value =
        (a.recipe.generator === 'assembly' ? a.root.children.indexOf(o) : 0) + ':' + slot;
      render();
    }
  }
  list.onchange = render;
  reset.onclick = () => {
    write(null);
    remember();
    render();
  };
  return { sync, pick };
}

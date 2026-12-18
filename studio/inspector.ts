import { $ } from './dom.ts';
import type { Asset, Field } from '../src/types.ts';
export interface Definition {
  title: string;
  tag: string;
  fields: Record<string, Field>;
  random?: boolean;
}
export function editor(
  data: Asset,
  def: Definition,
  current: () => Asset,
  show: (v: unknown, refresh: boolean) => void,
  apply: (v: unknown) => void,
  remember: () => void,
  fit: () => void,
) {
  const id = data.generator,
    fields = $('fields');
  fields.replaceChildren();
  $('name').textContent = def.title;
  $('reset').disabled = id === 'assembly' || id === 'staticMesh';
  if (id === 'staticMesh')
    fields.textContent = '外部静态网格 · 保留形状与基础色，可变换部件，不含生成参数。';
  if (id === 'assembly')
    fields.textContent = '选择成员后用 W / E / R 调整。点资产旁的 + 继续添加。';
  for (const el of $('items').querySelectorAll('button'))
    el.classList.toggle('on', el.dataset.id === id);
  if (data.generator === 'assembly' || data.generator === 'staticMesh') return;
  const params: Record<string, string | number> = data.params;
  for (const [key, [label, val, min, max, step]] of Object.entries(def.fields)) {
    const row = document.createElement('label'),
      isColor = typeof val === 'string';
    row.innerHTML = `<div class="row">${label}<output></output></div><input type="${isColor ? 'color' : 'range'}">`;
    const input = row.querySelector('input')!,
      out = row.querySelector('output')!;
    if (!isColor) Object.assign(input, { min, max, step });
    input.value = out.textContent = String(params[key]);
    input.oninput = () => {
      out.textContent = input.value;
      const r = current();
      if (r.generator === 'assembly') return;
      show(
        { ...r, params: { ...r.params, [key]: isColor ? input.value : Number(input.value) } },
        false,
      );
    };
    input.onchange = () => {
      remember();
      fit();
    };
    fields.append(row);
  }
  if (def.random) {
    const row = document.createElement('div');
    row.className = 'row';
    row.innerHTML =
      '<span>种子</span><input type="number" min="0" max="4294967295"><button>换一组</button>';
    const el = row.querySelector('input')!;
    el.value = String(data.seed);
    el.onchange = () => {
      if (!el.checkValidity() || !el.value) {
        el.value = String(data.seed);
        return;
      }
      apply({ ...current(), seed: +el.value });
    };
    row.querySelector('button')!.onclick = () =>
      apply({ ...current(), seed: crypto.getRandomValues(new Uint32Array(1))[0] });
    fields.append(row);
  }
}

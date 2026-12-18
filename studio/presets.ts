import { defaults, patch, type PBR } from '../src/materials/schema.ts';
import { message } from './dom.ts';
interface Preset {
  name: string;
  material: PBR;
}
const builtins: Preset[] = (
  [
    ['胡桃木', 'wood', '#995d36', 0.58, 0],
    ['青灰岩', 'rock', '#849597', 0.94, 0],
    ['鞍革', 'leather', '#893e26', 0.61, 0],
    ['靛蓝织物', 'fabric', '#42618c', 0.93, 0],
    ['拉丝黄铜', 'metal', '#e3af54', 0.31, 0.88],
  ] as const
).map(([name, pattern, color, roughness, metalness]) => ({
  name,
  material: { ...defaults, pattern, color, roughness, metalness },
}));
export function decode(raw: string): Preset {
  const v = JSON.parse(raw);
  if (
    v?.format !== 'moso.material' ||
    v.version !== 1 ||
    typeof v.name !== 'string' ||
    !v.name.trim() ||
    v.name.length > 48
  )
    throw Error('材质预设格式或名称错误');
  return { name: v.name.trim(), material: { ...defaults, ...patch(v.material) } };
}
function encode(p: Preset) {
  return JSON.stringify({ format: 'moso.material', version: 1, ...p }, null, 2);
}
export function presets(
  host: HTMLElement,
  current: () => PBR | undefined,
  apply: (p: PBR) => void,
) {
  const search = document.createElement('input'),
    list = document.createElement('div'),
    status = document.createElement('small'),
    file = document.createElement('input');
  search.type = 'search';
  search.placeholder = '搜索材质名称';
  file.type = 'file';
  file.accept = '.json';
  file.hidden = true;
  host.className = 'presets';
  host.append(search, file);
  let favorites = false;
  function button(el: HTMLElement, title: string, fn: () => void) {
    const b = document.createElement('button');
    b.textContent = b.title = title;
    b.onclick = () => {
      try {
        status.textContent = '';
        fn();
      } catch (e) {
        status.textContent = message(e);
      }
    };
    el.append(b);
    return b;
  }
  const prefix = 'moso:material:1:',
    star = 'moso:star:1:';
  function add(raw: string) {
    const p = decode(raw);
    localStorage.setItem(prefix + crypto.randomUUID(), encode(p));
    favorites = false;
    search.value = '';
    render();
    status.textContent = '已保存 · ' + p.name;
  }
  function save() {
    const name = prompt('材质名称（最多 48 字）');
    const material = current();
    if (name && material) add(encode({ name, material }));
  }
  button(host, '保存当前', save);
  button(host, '导入', () => file.click());
  const filter = button(host, '仅收藏', () => {
    favorites = !favorites;
    render();
  });
  host.append(status, list);
  file.onchange = async () => {
    const f = file.files?.[0];
    file.value = '';
    if (!f) return;
    try {
      if (f.size > 16384) throw Error('预设不能超过 16 KiB');
      add(await f.text());
    } catch (e) {
      status.textContent = message(e);
    }
  };
  function render() {
    list.replaceChildren();
    filter.classList.toggle('on', favorites);
    const rows = new Map<string, Preset>();
    builtins.forEach((p) => rows.set(p.material.pattern, p));
    const stars = new Set<string>();
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)!;
        if (k.startsWith(star)) stars.add(k.slice(star.length));
        if (k.startsWith(prefix))
          try {
            rows.set(k, decode(localStorage.getItem(k)!));
          } catch {
            status.textContent = '已跳过损坏的预设';
          }
      }
    } catch {
      status.textContent = '浏览器存储不可用';
    }
    for (const [id, p] of rows) {
      const fav = stars.has(id);
      if ((favorites && !fav) || !p.name.toLowerCase().includes(search.value.trim().toLowerCase()))
        continue;
      const row = document.createElement('div');
      row.className = 'presetRow';
      const b = button(row, p.name, () => apply({ ...p.material }));
      b.style.borderLeft = '14px solid ' + p.material.color;
      b.title = `${p.name} · 粗糙度 ${p.material.roughness} · 金属度 ${p.material.metalness} · 点击应用`;
      button(row, fav ? '★' : '☆', () => {
        if (fav) localStorage.removeItem(star + id);
        else localStorage.setItem(star + id, '1');
        render();
      });
      button(row, '导出', () => {
        const a = document.createElement('a');
        a.download = p.name + '.moso.material.json';
        a.href = URL.createObjectURL(new Blob([encode(p)], { type: 'application/json' }));
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      });
      if (id.startsWith(prefix))
        button(row, '删除', () => {
          if (!confirm('删除材质「' + p.name + '」？已应用的模型不受影响。')) return;
          if (localStorage.getItem(id) !== encode(p)) throw Error('预设已变化，请刷新');
          localStorage.removeItem(id);
          localStorage.removeItem(star + id);
          render();
        });
      list.append(row);
    }
    if (!list.childElementCount) list.append('没有匹配的材质');
  }
  search.oninput = render;
  window.addEventListener('storage', render);
  render();
}

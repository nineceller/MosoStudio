import { mobile } from './mobile.ts';
import { materialEditor } from './material-editor.ts';
import { rendering } from './rendering.ts';
import { lighting } from './lighting.ts';
import { createThumbnail } from './thumbnail.ts';
import { bindFiles } from './files.ts';
import * as T from 'three';
import { TransformControls } from 'three/addons/controls/TransformControls.js';

import { createMoso } from '../src/core.ts';
import { $ } from './dom.ts';
import { message } from './dom.ts';
import { createViewport } from './viewport.ts';
import { bindCamera } from './camera.ts';
import { bindTransform } from './transform.ts';
import { bindSelection } from './selection.ts';
import { createHistory } from './history.ts';
import { editor, type Definition } from './inspector.ts';
import type { Asset, Instance, ModelId } from '../src/types.ts';
import type { AssetDocument } from './library.ts';
const view = createViewport(),
  { canvas, scene, camera, orbit, renderer, lines } = view,
  forge = createMoso(T);
let asset: Instance,
  grid: T.GridHelper,
  size: T.Vector3,
  center: T.Vector3,
  wire = false;
const render = rendering(view, draw);
function draw() {
  if (!asset || !renderer) return;
  const old = new Map<T.Mesh, T.Material | T.Material[]>();
  if (wire)
    asset.root.traverse((o) => {
      if (o instanceof T.Mesh) {
        old.set(o, o.material);
        o.material = lines;
      }
    });
  let calls = 0;
  try {
    if (render) calls = render(asset.root, wire);
    else renderer.render(scene, camera);
  } finally {
    for (const [o, m] of old) o.material = m;
  }
  $('info').textContent = `${stats}\u3000·\u3000${calls} 次主绘制`;
}
let stats = '',
  part = '',
  activeId = '';
function inspect() {
  const children = asset.root.children,
    groups = new Map([['', children]]);
  for (const o of children) {
    if (!groups.has(o.name)) groups.set(o.name, []);
    groups.get(o.name)!.push(o);
  }
  if (!groups.has(part)) part = '';
  const current = groups.get(part)!;
  let n = 0;
  for (const o of children) {
    o.visible = !part || o.name === part;
    if (o.visible)
      o.traverse((m) => {
        if (m instanceof T.Mesh)
          n += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3;
      });
  }
  $('parts').textContent =
    (part ? '单独预览 · ' + part : '完整模型') +
    ' / ' +
    current.length +
    ' 个网格，' +
    n.toLocaleString() +
    ' 三角面。参数及导出作用于完整模型。';
  $('tree').replaceChildren();
  for (const [id, list] of groups) {
    const b = document.createElement('button');
    b.textContent = id ? '└ ' + id : '全部部件';
    b.classList.toggle('on', id === part);
    const qty = document.createElement('small');
    qty.textContent = String(list.length);
    b.append(qty);
    b.onclick = () => {
      part = id;
      inspect();
      draw();
    };
    $('tree').append(b);
  }
  options();
}
function filter() {
  let n = 0;
  const q = $('search').value.trim().toLowerCase();
  for (const b of $('items').querySelectorAll('button')) {
    b.hidden = !(b.dataset.id + ' ' + b.textContent).toLowerCase().includes(q);
    if (!b.hidden) n++;
  }
  $('count').textContent = n + ' / ' + forge.registry.size;
}
$('search').oninput = filter;
$('fit').onclick = () => fit();
$('focus').onclick = () => {
  $('focus').textContent = document.body.classList.toggle('focus') ? '退出专注' : '专注模式';
};
const menus = document.querySelectorAll<HTMLDetailsElement>('header details');
function closeMenus(except?: Element | null) {
  for (const m of menus) if (m !== except) m.open = false;
}
document.addEventListener('click', (e) => {
  if (!(e.target instanceof Element)) return;
  const item = e.target.closest<HTMLElement>('[data-for]');
  closeMenus(item ? null : e.target.closest('header details'));
  if (item?.dataset.for) document.getElementById(item.dataset.for)?.click();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeMenus();
    if (document.body.classList.contains('focus')) $('focus').click();
  }
});
const fit = bindCamera(
  view,
  () => ({ size, center }),
  () => !!asset,
  draw,
);
import { library } from './library.ts';
const timeline = createHistory();
let base: AssetDocument | null = null,
  baseline = '',
  title = '',
  db: ReturnType<typeof library> | undefined;
function dirty() {
  return !!asset && JSON.stringify(asset.recipe) !== baseline;
}
function label() {
  const text = title + (base ? ' · v' + base.version : ' · 新建') + (dirty() ? ' *' : '');
  $('doc').textContent = text;
  $('identity').textContent = text;
  document.title = text + ' — Moso Studio';
}
function report(err: unknown) {
  if (!(err instanceof Error)) return void ($('status').textContent = String(err));
  $('status').textContent =
    err.name === 'QuotaExceededError' ? '空间不足，未保存。请导出配方备份。' : message(err);
}
function openDoc(
  recipe: unknown,
  record: AssetDocument | null = null,
  name = '',
  imported = false,
) {
  const data = forge.validate(recipe);
  if (dirty() && !confirm('放弃当前未保存的修改？取消后可先保存。')) return;
  selected = part = '';
  show(data);
  base = record;
  if (base) recent.set(base.id, Date.now());
  title = record?.name || name || definition(data.generator).title;
  baseline = imported ? '' : JSON.stringify(asset.recipe);
  timeline.reset();
  remember();
  versions();
  browse();
}
function versions() {
  const el = $('versions');
  el.replaceChildren(new Option('历史版本 · 最近 10 次', ''));
  for (const v of base?.past ?? [])
    el.add(
      new Option('v' + v.version + ' · ' + new Date(v.time).toLocaleString(), String(v.version)),
    );
  el.disabled = el.options.length === 1;
}
$('versions').onchange = () => {
  const v = base?.past.find((x) => String(x.version) === $('versions').value);
  $('versions').value = '';
  if (v)
    try {
      apply(forge.validate(v.recipe));
      $('status').textContent = '已载入 v' + v.version + '，可撤销，保存后生成新版';
    } catch (err) {
      report(err);
    }
};

$('category').add(new Option('外部', '外部'));
function definition(id: string): Definition {
  return id === 'staticMesh'
    ? { title: '静态网格', tag: '外部', fields: {} }
    : id === 'assembly'
      ? { title: '组合模型', tag: '组合', fields: {} }
      : forge.registry.get(id)!;
}
$('category').add(new Option('组合', '组合'));
const recent = new Map<string, number>();
for (const tag of new Set([...forge.registry.values()].map((d) => d.tag)))
  $('category').add(new Option(tag, tag));
$('query').oninput = $('category').onchange = $('order').onchange = browse;
const thumbnail = createThumbnail(view, forge, draw);
function card(d: AssetDocument, def: Definition) {
  const store = db!;
  const row = document.createElement('article'),
    b = document.createElement('button'),
    text = document.createElement('span'),
    meta = document.createElement('small'),
    img = new Image();
  img.alt = '';
  img.hidden = true;
  text.textContent = d.name;
  meta.textContent = def.tag + ' · v' + d.version;
  text.append(meta);
  b.append(img, text);
  b.classList.toggle('on', d.id === base?.id);
  b.title = d.name + ' · ' + new Date(d.time).toLocaleString();
  b.onclick = () => {
    try {
      const r = store.read(d.id);
      openDoc(r.recipe, r);
    } catch (err) {
      report(err);
    }
  };
  row.append(b);
  function action(icon: string, hint: string, fn: () => void) {
    const el = document.createElement('button');
    el.textContent = icon;
    el.title = hint;
    el.setAttribute('aria-label', hint + ' ' + d.name);
    el.onclick = () => {
      try {
        fn();
      } catch (err) {
        report(err);
      }
    };
    row.append(el);
    return el;
  }
  if (d.recipe.generator !== 'assembly')
    action('+', '添加到当前组合', () => {
      const r = asset.recipe,
        items = r.generator === 'assembly' ? r.items : [r],
        member = store.read(d.id).recipe;
      if (member.generator === 'assembly') throw Error('禁止嵌套组合');
      const next = forge.combine(
        [...items, member],
        r.generator === 'assembly' ? r.transforms : undefined,
      );
      if (r.generator === 'assembly') apply(next);
      else {
        openDoc(next, null, '新组合', true);
      }
    });
  action(d.favorite ? '★' : '☆', d.favorite ? '取消收藏' : '收藏', () => {
    store.favorite(d.id);
    browse();
  }).classList.toggle('on', !!d.favorite);
  action('×', '删除', () => {
    if (!confirm('删除「' + d.name + '」及全部历史版本？此操作不可撤销。')) return;
    store.remove(d);
    if (base?.id === d.id) {
      base = null;
      baseline = '';
      label();
      versions();
    }
    browse();
  });
  requestAnimationFrame(() => {
    if (row.isConnected)
      try {
        thumbnail(d, img);
      } catch {
        img.hidden = true;
      }
  });
  return row;
}
function browse() {
  const list = $('mine');
  list.replaceChildren();
  if (!db) {
    list.textContent = '存储不可用，请导出配方';
    return;
  }
  try {
    const { docs, skipped } = db.list();
    const q = $('query').value.trim().toLowerCase(),
      tag = $('category').value,
      order = $('order').value;
    if (order === 'name') docs.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
    if (order === 'recent') docs.sort((a, b) => (recent.get(b.id) || 0) - (recent.get(a.id) || 0));
    for (const d of docs) {
      const def = definition(d.recipe.generator);
      if ((tag && tag !== def.tag) || (order === 'star' && !d.favorite)) continue;
      if ([d.name, d.recipe.generator, def.title, def.tag].join(' ').toLowerCase().includes(q))
        list.append(card(d, def));
    }
    if (!list.childElementCount)
      list.append(docs.length ? '没有匹配的资产' : '保存后在这里打开资产');
    if (skipped) list.append('已跳过 ' + skipped + ' 条损坏记录');
  } catch (err) {
    report(err);
  }
}
function saveDoc(copy = false, rename = false) {
  if (!db) return report(Error('存储不可用，请导出配方'));
  const name = copy || rename || !base ? prompt('资产名称', title + (copy ? ' 副本' : '')) : title;
  if (name === null) return;
  try {
    base = db.save(copy ? null : base, name, asset.recipe);
    title = base.name;
    baseline = JSON.stringify(asset.recipe);
    remember();
    versions();
    browse();
    $('status').textContent = '已保存至本浏览器 · ' + title;
  } catch (err) {
    report(err);
  }
}
$('save').onclick = () => saveDoc();
$('saveAs').onclick = () => saveDoc(true);
$('rename').onclick = () => saveDoc(false, true);
window.addEventListener('beforeunload', (e) => {
  if (dirty()) {
    e.preventDefault();
    e.returnValue = true;
  }
});
window.addEventListener('storage', browse);
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.code === 'KeyS') {
    e.preventDefault();
    if (!tool.dragging) saveDoc(e.shiftKey);
  }
});
function remember() {
  label();
  timeline.record(JSON.stringify(asset.recipe));
  $('undo').disabled = !timeline.canUndo;
  $('redo').disabled = !timeline.canRedo;
}
const materials = materialEditor(
  () => asset,
  (v) => show(forge.validate(v), false, true),
  remember,
);
function show(data: Asset, refresh = true, painting = false) {
  const next = forge.build(data);
  tool.detach();
  asset?.dispose();
  asset = next;
  markTemplate(data.generator);
  scene.add(asset.root);
  label();
  const box = new T.Box3().setFromObject(asset.root, true);
  size = box.getSize(new T.Vector3());
  center = box.getCenter(new T.Vector3());
  let faces = 0,
    meshes = 0;
  asset.root.traverse((o) => {
    if (o instanceof T.Mesh) {
      meshes++;
      faces += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
    }
  });
  if (grid) {
    scene.remove(grid);
    grid.dispose();
  }
  grid = new T.GridHelper(3 * size.length(), 30, 0x81bcac, 0x657278);
  grid.material.transparent = true;
  grid.material.opacity = 0.39;
  grid.visible = $('grid').classList.contains('on');
  scene.add(grid);
  if (activeId !== data.generator) {
    selected = '';
    part = '';
    activeId = data.generator;
  }
  $('size').textContent =
    size
      .toArray()
      .map((x) => x.toFixed(3))
      .join(' × ') + ' m';
  stats = `${meshes} 网格 · ${faces.toLocaleString()} 三角面`;
  $('info').textContent = stats;
  $('status').textContent = renderer ? '本地编辑 · 就绪' : '无 WebGL 预览';
  inspect();
  if (!painting) materials.sync();
  if (refresh) {
    editor(
      data,
      definition(data.generator),
      () => asset.recipe,
      (v, refresh) => show(forge.validate(v), refresh),
      apply,
      remember,
      fit,
    );
    fit(0);
  } else draw();
}
function apply(data: unknown) {
  show(forge.validate(data));
  remember();
}
function travel(redo: boolean) {
  timeline.travel(redo, (s) => show(forge.validate(JSON.parse(s))));
  remember();
}
$('undo').onclick = () => travel(false);
$('redo').onclick = () => travel(true);
$('reset').onclick = () => {
  const id = asset.recipe.generator;
  if (id !== 'assembly' && id !== 'staticMesh') apply(forge.recipe(id as ModelId));
};
const icons = [
  'M16 2L7 14H11L4 23H28L21 14H25Z M16 23V30',
  'M2 23L9 9L22 6L30 21L23 27H8Z M9 9L18 15L22 6M18 15L23 27',
  'M4 29L24 7M9 24Q3 7 27 3Q29 23 9 24Z',
  'M3 7L16 3L29 7L26 23L16 30L6 23Z M8 13L14 16L9 17Z M24 13L18 16L23 17Z',
  'M3 9L16 2L29 9V23L16 30L3 23Z M3 9L16 16L29 9M16 16V30',
];
for (const [id, d] of forge.registry) {
  const b = document.createElement('button');
  b.dataset.id = id;
  b.innerHTML = `<svg viewBox="0 0 32 32"><path d="${icons.shift() ?? (d.tag === '动物' ? 'M5 15L4 4L12 9Q16 7 20 9L28 4L27 15Q31 29 16 29Q1 29 5 15M11 16V19M21 16V19M14 22H18' : 'M10 10a6 6 0 1 0 12 0a6 6 0 1 0 -12 0M5 30v-4q0-8 11-8t11 8v4')}"/></svg><div>${d.title}<small>${d.tag}</small></div>`;
  b.onclick = () => openDoc(forge.recipe(id as ModelId));
  $('items').append(b);
}
Array.from($('views').querySelectorAll('button'))
  .slice(0, 4)
  .forEach((b, i) => (b.onclick = () => fit(i)));
$('wire').onclick = () => {
  wire = $('wire').classList.toggle('on');
  draw();
};
$('grid').onclick = () => {
  grid.visible = $('grid').classList.toggle('on');
  draw();
};
bindFiles(
  forge,
  () => asset,
  () => title,
  openDoc,
);
let selected = '';
const tool = new TransformControls(camera, canvas),
  boxHelper = new T.BoxHelper(new T.Group(), 0x84ffda);
boxHelper.visible = false;
tool.setSize(0.78);
scene.add(tool.getHelper(), boxHelper);
function readout() {
  const o = tool.object;
  boxHelper.visible = !!o;
  $('zoomPart').disabled = !o;
  $('restorePart').disabled = !asset.recipe.transforms?.[selected];
  if (!o) {
    $('coords').textContent = '在视口中点选或从列表选择';
    return;
  }
  boxHelper.setFromObject(o);
  const fmt = (v: T.Vector3 | T.Euler, k = 1) =>
    [v.x, v.y, v.z]
      .slice(0, 3)
      .map((x) => (x * k).toFixed(3))
      .join('  ');
  $('coords').textContent =
    `位置 m  ${fmt(o.position)}\n旋转 °  ${fmt(o.rotation, 180 / Math.PI)}\n缩放    ${fmt(o.scale)}`;
}
function select(id: string, face?: T.Object3D, index?: number, silent = false) {
  const o = asset.root.children.find((v) => v.visible && v.userData.partId === id);
  if (!silent) materials.pick(o, face, index);
  selected = o ? id : '';
  $('piece').value = selected;
  if (o) tool.attach(o);
  else tool.detach();
  readout();
  draw();
}
function options() {
  const el = $('piece');
  el.replaceChildren(new Option('选择部件…', ''));
  const counts = new Map<string, number>();
  for (const o of asset.root.children) {
    if (!o.visible) continue;
    const n = (counts.get(o.name) || 0) + 1;
    counts.set(o.name, n);
    el.add(new Option(`${o.name} · ${n}`, o.userData.partId));
  }
  select(selected, undefined, undefined, true);
}
$('piece').onchange = () => select($('piece').value);
$('restorePart').onclick = () => {
  const r = structuredClone(asset.recipe);
  if (!r.transforms) return;
  delete r.transforms[selected];
  if (!Object.keys(r.transforms).length) delete r.transforms;
  apply(r);
};
$('zoomPart').onclick = () => {
  if (!tool.object) return;
  const box = new T.Box3().setFromObject(tool.object, true),
    dir = camera.position.clone().sub(orbit.target).normalize();
  box.getCenter(orbit.target);
  camera.position
    .copy(orbit.target)
    .addScaledVector(
      dir,
      (box.getSize(new T.Vector3()).length() * 1.8) / Math.min(1, camera.aspect),
    );
  orbit.update();
  draw();
};
bindTransform(tool, draw, select);
bindSelection(canvas, camera, tool, () => asset.root, select);
tool.addEventListener('dragging-changed', (e) => {
  orbit.enabled = !e.value;
});
tool.addEventListener('change', draw);
tool.addEventListener('objectChange', () => {
  const o = tool.object;
  if (!o) return;
  const s = o.scale;
  for (const k of ['x', 'y', 'z'] as const) s[k] = Math.max(0.001, Math.abs(s[k]));
  readout();
  draw();
});
tool.addEventListener('mouseUp', () => {
  if (!tool.object) return;
  try {
    asset.capture(tool.object);
    remember();
    const b = new T.Box3().setFromObject(asset.root, true);
    b.getSize(size);
    b.getCenter(center);
    $('size').textContent =
      size
        .toArray()
        .map((v) => v.toFixed(3))
        .join(' × ') + ' m';
    readout();
    draw();
  } catch (e) {
    show(JSON.parse(timeline.current));
    $('status').textContent = message(e);
  }
});
try {
  db = library(window.localStorage, forge.validate);
} catch {
  /* browse() displays the export-only fallback when storage is blocked. */
}
const markTemplate = mobile(forge, thumbnail, (id) => openDoc(forge.recipe(id)));
filter();
openDoc(
  window.matchMedia?.('(max-width: 850px), (pointer: coarse) and (max-width: 1024px)').matches
    ? forge.recipe('man')
    : forge.recipe('pine'),
);
lighting(view.lights, draw);

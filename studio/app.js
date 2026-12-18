import * as T from 'three';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { createMoso } from '../src/index.js';
const $ = (id) => document.getElementById(id),
  canvas = document.querySelector('canvas'),
  forge = createMoso(T),
  scene = new T.Scene(),
  camera = new T.PerspectiveCamera(38, 1, 0.001, 200),
  orbit = new OrbitControls(camera, canvas);
let renderer,
  asset,
  grid,
  size,
  center,
  wire = false,
  angle = 0;
try {
  renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
} catch {
  $('warn').textContent = '预览需要 WebGL 2，请使用支持硬件加速的浏览器。配方与模型仍可导出。';
}
const sun = new T.DirectionalLight(0xffebce, 2.25),
  rim = new T.DirectionalLight(0xbde6ff, 1.5);
sun.position.set(-3, 5, 4);
rim.position.set(3, 3, -4);
scene.add(sun, rim, new T.HemisphereLight(0xffffff, 0xe2c6b0, 1.6));
const lines = new T.MeshBasicMaterial({ wireframe: true, color: 0xacead7 });
function draw() {
  if (!asset || !renderer) return;
  const old = new Map();
  if (wire)
    asset.root.traverse((o) => {
      if (o.isMesh) {
        old.set(o, o.material);
        o.material = lines;
      }
    });
  try {
    renderer.render(scene, camera);
  } finally {
    for (const [o, m] of old) o.material = m;
  }
  $('info').textContent = `${stats}\u3000·\u3000${renderer.info.render.calls} 次绘制`;
}
let stats = '',
  part = '',
  activeId = '';
function inspect() {
  const children = asset.root.children,
    groups = new Map([['', children]]);
  for (const o of children) {
    if (!groups.has(o.name)) groups.set(o.name, []);
    groups.get(o.name).push(o);
  }
  if (!groups.has(part)) part = '';
  const current = groups.get(part);
  let n = 0;
  for (const o of children) {
    o.visible = !part || o.name === part;
    if (o.visible)
      o.traverse((m) => {
        if (m.isMesh) n += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3;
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
    qty.textContent = list.length;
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
  for (const b of $('items').children) {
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
const menus = document.querySelectorAll('header details');
function closeMenus(except) {
  for (const m of menus) if (m !== except) m.open = false;
}
document.addEventListener('click', (e) => {
  const item = e.target.closest('[data-for]');
  closeMenus(item ? null : e.target.closest('header details'));
  if (item) $(item.dataset.for).click();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeMenus();
    if (document.body.classList.contains('focus')) $('focus').click();
  }
});
orbit.addEventListener('change', draw);
function fit(i = angle) {
  angle = i;
  camera.far = Math.max(200, (size.length() * 12) / Math.min(1, camera.aspect));
  camera.near = Math.max(0.00001, Math.min(0.001, size.length() / 1000));
  camera.updateProjectionMatrix();
  const dir = new T.Vector3(
    ...[
      [0.55, 0.34, 1],
      [0, 0, 1],
      [1, 0, 0],
      [0, 1, 0.00001],
    ][i],
  );
  orbit.target.copy(center);
  camera.position
    .copy(center)
    .addScaledVector(dir.normalize(), (size.length() * 1.74) / Math.min(1, camera.aspect));
  orbit.update();
  draw();
}
new ResizeObserver(() => {
  if (!canvas.clientWidth || !canvas.clientHeight) return;
  camera.aspect = canvas.clientWidth / canvas.clientHeight;
  camera.updateProjectionMatrix();
  renderer?.setSize(canvas.clientWidth, canvas.clientHeight, false);
  if (asset) fit();
}).observe(canvas);
import { library } from './library.ts';
const history = [],
  future = [];
let committed,
  base = null,
  baseline = '',
  title = '',
  db;
function dirty() {
  return !!asset && JSON.stringify(asset.recipe) !== baseline;
}
function label() {
  const text = title + (base ? ' · v' + base.version : ' · 新建') + (dirty() ? ' *' : '');
  $('doc').textContent = text;
  $('identity').textContent = text;
  document.title = text + ' — Moso Studio';
}
function report(err) {
  $('status').textContent =
    err.name === 'QuotaExceededError' ? '空间不足，未保存。请导出配方备份。' : err.message;
}
function openDoc(recipe, record = null, name = '', imported = false) {
  const data = forge.validate(recipe);
  if (dirty() && !confirm('放弃当前未保存的修改？取消后可先保存。')) return;
  selected = part = '';
  show(data);
  base = record;
  if (base) recent.set(base.id, Date.now());
  title = record?.name || name || definition(data.generator).title;
  baseline = imported ? '' : JSON.stringify(asset.recipe);
  history.length = future.length = 0;
  committed = null;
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
$('versions').onchange = (e) => {
  const v = base?.past.find((x) => String(x.version) === e.target.value);
  e.target.value = '';
  if (v)
    try {
      apply(forge.validate(v.recipe));
      $('status').textContent = '已载入 v' + v.version + '，可撤销，保存后生成新版';
    } catch (err) {
      report(err);
    }
};
import { importGLB } from './glb.ts';
$('category').add(new Option('外部', '外部'));
function definition(id) {
  return id === 'staticMesh'
    ? { title: '静态网格', tag: '外部', fields: {} }
    : id === 'assembly'
      ? { title: '组合模型', tag: '组合', fields: {} }
      : forge.registry.get(id);
}
$('category').add(new Option('组合', '组合'));
const thumbs = new Map(),
  recent = new Map();
for (const tag of new Set([...forge.registry.values()].map((d) => d.tag)))
  $('category').add(new Option(tag, tag));
$('query').oninput = $('category').onchange = $('order').onchange = browse;
function thumbnail(d, img) {
  if (!renderer) return;
  if (thumbs.has(d.token)) {
    img.src = thumbs.get(d.token);
    img.hidden = false;
    return;
  }
  const preview = new T.Scene(),
    cam = new T.PerspectiveCamera(35, 1, 0.001, 200000),
    model = forge.build(d.recipe);
  try {
    preview.background = new T.Color(0x303b42);
    preview.add(
      model.root,
      sun.clone(),
      rim.clone(),
      new T.HemisphereLight(0xffffff, 0xe2c6b0, 1.6),
    );
    const sphere = new T.Box3().setFromObject(model.root, true).getBoundingSphere(new T.Sphere());
    cam.position
      .set(0.55, 0.34, 1)
      .normalize()
      .multiplyScalar(sphere.radius * 3.6)
      .add(sphere.center);
    cam.lookAt(sphere.center);
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const side = Math.min(canvas.width, canvas.height);
    if (!side) return;
    const vp = renderer.getViewport(new T.Vector4());
    try {
      renderer.setViewport(0, 0, side / renderer.getPixelRatio(), side / renderer.getPixelRatio());
      renderer.render(preview, cam);
      c.getContext('2d').drawImage(canvas, 0, canvas.height - side, side, side, 0, 0, 96, 96);
    } finally {
      renderer.setViewport(vp);
      draw();
    }
    img.src = c.toDataURL('image/webp', 0.82);
    img.hidden = false;
    thumbs.set(d.token, img.src);
    if (thumbs.size > 100) thumbs.delete(thumbs.keys().next().value);
  } finally {
    model.dispose();
  }
}
function card(d, def) {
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
      const r = db.read(d.id);
      openDoc(r.recipe, r);
    } catch (err) {
      report(err);
    }
  };
  row.append(b);
  function action(icon, hint, fn) {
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
        items = r.items ?? [r],
        next = forge.combine([...items, db.read(d.id).recipe], r.items ? r.transforms : undefined);
      if (r.items) apply(next);
      else {
        openDoc(next, null, '新组合', true);
      }
    });
  action(d.favorite ? '★' : '☆', d.favorite ? '取消收藏' : '收藏', () => {
    db.favorite(d.id);
    browse();
  }).classList.toggle('on', !!d.favorite);
  action('×', '删除', () => {
    if (!confirm('删除「' + d.name + '」及全部历史版本？此操作不可撤销。')) return;
    db.remove(d);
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
  let s = JSON.stringify(asset.recipe);
  if (s !== committed) {
    if (committed) history.push(committed);
    if (history.length > 80) history.shift();
    future.length = 0;
    committed = s;
  }
  $('undo').disabled = !history.length;
  $('redo').disabled = !future.length;
}
function show(data, refresh = true) {
  let next = forge.build(data);
  tool.detach();
  asset?.dispose();
  asset = next;
  scene.add(asset.root);
  label();
  let box = new T.Box3().setFromObject(asset.root, true);
  size = box.getSize(new T.Vector3());
  center = box.getCenter(new T.Vector3());
  let faces = 0,
    meshes = 0;
  asset.root.traverse((o) => {
    if (o.isMesh) {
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
  if (refresh) {
    editor(data);
    fit(0);
  } else draw();
}
function apply(data) {
  show(data);
  remember();
}
function travel(a, b) {
  if (!a.length) return;
  b.push(committed);
  committed = a.pop();
  show(JSON.parse(committed));
  remember();
}
$('undo').onclick = () => travel(history, future);
$('redo').onclick = () => travel(future, history);
$('reset').onclick = () => apply(forge.recipe(asset.recipe.generator));
function editor(data) {
  const id = data.generator,
    def = definition(id),
    fields = $('fields');
  fields.replaceChildren();
  $('name').textContent = def.title;
  $('reset').disabled = !forge.registry.has(id);
  if (id === 'staticMesh')
    fields.textContent = '外部静态网格 · 保留形状与基础色，可变换部件，不含生成参数。';
  if (data.items) fields.textContent = '选择成员后用 W / E / R 调整。点资产旁的 + 继续添加。';
  for (let el of $('items').children) el.classList.toggle('on', el.dataset.id === id);
  for (let [key, [label, val, min, max, step]] of Object.entries(def.fields)) {
    const row = document.createElement('label'),
      isColor = typeof val === 'string';
    row.innerHTML = `<div class="row">${label}<output></output></div><input type="${isColor ? 'color' : 'range'}">`;
    let input = row.querySelector('input'),
      out = row.querySelector('output');
    if (!isColor) Object.assign(input, { min, max, step });
    input.value = out.textContent = data.params[key];
    input.oninput = () => {
      out.textContent = input.value;
      let r = asset.recipe;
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
    let row = document.createElement('div');
    row.className = 'row';
    row.innerHTML =
      '<span>种子</span><input type="number" min="0" max="4294967295"><button>换一组</button>';
    let el = row.querySelector('input');
    el.value = data.seed;
    el.onchange = () => {
      if (!el.checkValidity() || !el.value) {
        el.value = asset.recipe.seed;
        return;
      }
      apply({ ...asset.recipe, seed: +el.value });
    };
    row.lastChild.onclick = () =>
      apply({ ...asset.recipe, seed: crypto.getRandomValues(new Uint32Array(1))[0] });
    fields.append(row);
  }
}
const icons = [
  'M16 2L7 14H11L4 23H28L21 14H25Z M16 23V30',
  'M2 23L9 9L22 6L30 21L23 27H8Z M9 9L18 15L22 6M18 15L23 27',
  'M4 29L24 7M9 24Q3 7 27 3Q29 23 9 24Z',
  'M3 7L16 3L29 7L26 23L16 30L6 23Z M8 13L14 16L9 17Z M24 13L18 16L23 17Z',
  'M3 9L16 2L29 9V23L16 30L3 23Z M3 9L16 16L29 9M16 16V30',
];
for (let [id, d] of forge.registry) {
  let b = document.createElement('button');
  b.dataset.id = id;
  b.innerHTML = `<svg viewBox="0 0 32 32"><path d="${icons.shift()}"/></svg><div>${d.title}<small>${d.tag}</small></div>`;
  b.onclick = () => openDoc(forge.recipe(id));
  $('items').append(b);
}
Array.from($('views').children)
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
function download(name, blob) {
  const a = document.createElement('a');
  a.download = name;
  a.href = URL.createObjectURL(blob);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
$('json').onclick = () =>
  download(
    title + '.moso.json',
    new Blob([JSON.stringify(asset.recipe, null, 2)], { type: 'application/json' }),
  );
$('glb').onclick = async () => {
  const filename = title + '.glb';
  let copy = forge.build(asset.recipe);
  try {
    const buffer = await new GLTFExporter().parseAsync(copy.root, { binary: true });
    download(filename, new Blob([buffer], { type: 'model/gltf-binary' }));
  } catch (e) {
    $('status').textContent = '导出失败：' + e.message;
  } finally {
    copy.dispose();
  }
};
$('load').onclick = () => $('file').click();
$('file').onchange = async (e) => {
  let file = e.target.files[0];
  if (!file) return;
  try {
    if (file.size > 32 * 1024 * 1024) throw Error('文件超过 32 MiB');
    const glb = /\.glb$/i.test(file.name);
    const r = glb
      ? await importGLB(await file.arrayBuffer(), forge)
      : JSON.parse(await file.text());
    openDoc(r, null, file.name.replace(/\.(?:(?:moso\.|forge\.)?json|glb)$/i, ''), true);
  } catch (err) {
    $('status').textContent = '导入失败：' + err.message;
  } finally {
    e.target.value = '';
  }
};
let selected = '',
  press = null;
const tool = new TransformControls(camera, canvas),
  boxHelper = new T.BoxHelper(new T.Group(), 0x84ffda),
  ray = new T.Raycaster();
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
  const fmt = (v, k = 1) =>
    v
      .toArray()
      .slice(0, 3)
      .map((x) => (x * k).toFixed(3))
      .join('  ');
  $('coords').textContent =
    `位置 m  ${fmt(o.position)}\n旋转 °  ${fmt(o.rotation, 180 / Math.PI)}\n缩放    ${fmt(o.scale)}`;
}
function select(id) {
  const o = asset.root.children.find((v) => v.visible && v.userData.partId === id);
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
  const counts = new Map();
  for (const o of asset.root.children) {
    if (!o.visible) continue;
    let n = (counts.get(o.name) || 0) + 1;
    counts.set(o.name, n);
    el.add(new Option(`${o.name} · ${n}`, o.userData.partId));
  }
  select(selected);
}
$('piece').onchange = (e) => select(e.target.value);
$('restorePart').onclick = () => {
  const r = structuredClone(asset.recipe);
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
const modes = [...document.querySelectorAll('[data-mode]')];
for (const b of modes)
  b.onclick = () => {
    if (tool.dragging) return;
    tool.setMode(b.dataset.mode);
    for (const m of modes) m.classList.toggle('on', m === b);
    $('space').disabled = tool.mode === 'scale';
    $('space').textContent = tool.mode === 'scale' || tool.space === 'local' ? '局部轴' : '世界轴';
    draw();
  };
$('space').onclick = () => {
  tool.setSpace(tool.space === 'local' ? 'world' : 'local');
  $('space').textContent = tool.space === 'local' ? '局部轴' : '世界轴';
  draw();
};
$('snap').onclick = () => {
  const on = $('snap').classList.toggle('on');
  $('snap').textContent = '吸附：' + (on ? '开' : '关');
  tool.setTranslationSnap(on ? 0.1 : null);
  tool.setRotationSnap(on ? Math.PI / 12 : null);
  tool.setScaleSnap(on ? 0.1 : null);
};
tool.addEventListener('dragging-changed', (e) => {
  orbit.enabled = !e.value;
  if (e.value) press = null;
});
tool.addEventListener('change', draw);
tool.addEventListener('objectChange', () => {
  const o = tool.object;
  if (!o) return;
  const s = o.scale;
  for (const k of ['x', 'y', 'z']) s[k] = Math.max(0.001, Math.abs(s[k]));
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
    show(JSON.parse(committed));
    $('status').textContent = e.message;
  }
});
canvas.addEventListener('pointerdown', (e) => {
  press = !tool.dragging && e.button === 0 && e.isPrimary ? [e.clientX, e.clientY] : null;
});
canvas.addEventListener('pointercancel', () => {
  press = null;
  tool.pointerUp(null);
});
canvas.addEventListener('pointerup', (e) => {
  const start = press;
  press = null;
  if (!start || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 4) return;
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(
    new T.Vector2(
      (2 * (e.clientX - r.left)) / r.width - 1,
      1 - (2 * (e.clientY - r.top)) / r.height,
    ),
    camera,
  );
  let hit = ray.intersectObjects(
    asset.root.children.filter((o) => o.visible),
    true,
  )[0]?.object;
  while (hit && hit.parent !== asset.root) hit = hit.parent;
  select(hit?.userData.partId);
});
document.addEventListener('keydown', (e) => {
  if (
    e.target.matches('input,select,textarea') ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    tool.dragging
  )
    return;
  if (e.key === 'Escape') select('');
  else if (e.code === 'KeyF') $('zoomPart').click();
  else modes[['KeyW', 'KeyE', 'KeyR'].indexOf(e.code)]?.click();
});
try {
  db = library(window.localStorage, forge.validate);
} catch {
  /* browse() displays the export-only fallback when storage is blocked. */
}
filter();
openDoc(forge.recipe('pine'));

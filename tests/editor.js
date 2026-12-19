import * as T from 'three';
import { rig } from '../studio/lighting.ts';
import { frameShadow } from '../studio/rendering.ts';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM, VirtualConsole } from 'jsdom';
import { decode } from '../studio/presets.ts';
assert.throws(() => decode('{}'));
assert.throws(() =>
  decode(
    JSON.stringify({ format: 'moso.material', version: 1, name: 'a', material: { opacity: 2 } }),
  ),
);
import { createHistory } from '../studio/history.ts';
const rigTest = rig(new T.Scene());
for (const preset of ['摄影棚', '户外', '阴天']) {
  rigTest.load(preset);
  for (const span of [0.001, 1, 5000]) {
    const c = new T.Vector3(13, 2, -1);
    frameShadow(rigTest.sun, c, span);
    assert.ok(Math.abs(rigTest.sun.position.distanceTo(c) - 2 * span) < 1e-8);
    assert.ok(rigTest.sun.shadow.camera.projectionMatrix.elements.every(Number.isFinite));
  }
}
const h = createHistory(2);
for (const v of ['A', 'B', 'C', 'D']) h.record(v);
assert.throws(() =>
  h.travel(false, () => {
    throw Error('load');
  }),
);
assert.equal(h.current, 'D');
h.travel(false, () => {});
h.travel(false, () => {});
assert.equal(h.current, 'B');
assert.equal(h.canUndo, false);
h.record('E');
assert.equal(h.canRedo, false);
h.reset();
assert.equal(h.canUndo, false);
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
assert.doesNotMatch(html, /\/\*(STYLES|APP)\*\/|<script[^>]* src=|<link[^>]*stylesheet/);
const errors = [];
const log = new VirtualConsole();
log.on('jsdomError', (e) => errors.push(e.detail ?? e));
const { window: w } = new JSDOM(html, {
  url: 'https://studio.test/',
  runScripts: 'dangerously',
  virtualConsole: log,
  pretendToBeVisual: true,
  beforeParse(w) {
    w.HTMLCanvasElement.prototype.getContext = () => null;
    w.ResizeObserver = class {
      observe() {}
    };
    Object.assign(w, {
      TextDecoder,
      TextEncoder,
      structuredClone,
      confirm: () => true,
      prompt: () => '松树测试',
    });
  },
});
try {
  if (errors.length) throw errors[0];
  const q = (s) => w.document.querySelector(s),
    click = (s) => q(s).click();
  assert.ok(w.document.styleSheets[0].cssRules.length > 30);
  assert.equal(q('#name').textContent, '山松');
  assert.equal(q('#piece').options.length, 106);
  const range = () => q('#fields input');
  const before = range().value;
  range().value = '8';
  for (const type of ['input', 'change']) range().dispatchEvent(new w.Event(type));
  click('#undo');
  assert.equal(range().value, before);
  click('#redo');
  assert.equal(range().value, '8');
  click('#save');
  assert.equal(w.localStorage.length, 1);
  click('#items [data-id="rock"]');
  assert.equal(q('#name').textContent, '玄岩');
  assert.ok(q('#undo').disabled);
  click('#mine button');
  assert.equal(range().value, '8');
  click('#mine [title="添加到当前组合"]');
  assert.equal(q('#name').textContent, '组合模型');
  click('[data-mode="rotate"]');
  click('#snap');
  assert.ok(q('#snap').classList.contains('on'));
  q('#piece').selectedIndex = 1;
  q('#piece').dispatchEvent(new w.Event('change'));
  assert.ok(!q('#zoomPart').disabled);
  const change = (s, v) => {
    const el = q(s);
    el.value = v;
    for (const t of ['input', 'change']) el.dispatchEvent(new w.Event(t));
  };
  const slot = '#materials select',
    metal = '[data-field="metalness"]';
  change(slot, '1:needles');
  change(metal, '0.82');
  click('#undo');
  assert.equal(q(metal).value, '0');
  click('#redo');
  assert.equal(q(metal).value, '0.82');
  change(slot, '0:needles');
  assert.equal(q(metal).value, '0');
  click('#items [data-id="mask"]');
  assert.equal(q(slot).options.length, 3);
  change(slot, '0:trim');
  change(metal, '0.79');
  click('#save');
  click('#materials button');
  assert.equal(q(metal).value, '0');
  click('#undo');
  assert.equal(q(metal).value, '0.79');
  if (errors.length) throw errors[0];
  click('.presetRow button');
  assert.equal(q('[data-field="pattern"]').value, 'wood');
  change('[data-field="textureScale"]', '4');
  click('.presets > button');
  assert.equal(w.document.querySelectorAll('.presetRow').length, 6);
  click('.presetRow:last-child button:nth-child(2)');
  click('.presets > button:nth-of-type(3)');
  assert.equal(w.document.querySelectorAll('.presetRow').length, 1);
  change(metal, '0.64');
  click('.presetRow button');
  assert.equal(q(metal).value, '0');
  click('.presetRow button:last-child');
  assert.equal(q('[data-field="textureScale"]').value, '4');
  assert.equal(q('.presetRow'), null);
  if (errors.length) throw errors[0];
  const previous = q('#undo').disabled;
  change('#lighting select', '户外');
  assert.equal(q('[data-field="light-0-power"]').value, '3.5');
  change('[data-field="light-1-temp"]', '4000');
  click('#lighting button');
  assert.equal(q('[data-field="light-1-temp"]').value, '6600');
  assert.equal(q('#undo').disabled, previous);
  if (errors.length) throw errors[0];
  change('#quality select', '电影');
  change('[data-field="ao"]', '1.2');
  change('[data-field="contact"]', '0');
  click('#wire');
  click('#grid');
  assert.equal(q('#quality select').value, '电影');
  assert.equal(q('[data-field="textureScale"]').value, '4');
  if (errors.length) throw errors[0];
  const phone = new JSDOM(html, {
    url: 'https://mobile.test',
    runScripts: 'dangerously',
    virtualConsole: log,
    beforeParse(win) {
      Object.assign(win, {
        matchMedia: () => ({ matches: true }),
        TextDecoder,
        TextEncoder,
        structuredClone,
        ResizeObserver: w.ResizeObserver,
      });
      win.HTMLCanvasElement.prototype.getContext = () => null;
    },
  });
  assert.equal(phone.window.document.querySelector('#name').textContent, '成年男性');
  phone.window.close();
  const models = () => [...w.document.querySelectorAll('#carousel button')];
  assert.equal(models().length, 6);
  click('#carousel [data-model="girl"]');
  assert.equal(q('#name').textContent, '女孩');
  click('#categories button:nth-child(2)');
  assert.equal(models().length, 12);
  for (const b of models()) {
    b.click();
    assert.equal(q('#name').textContent, b.textContent);
    assert.equal(q('#materials select').options.length, 4);
  }
  click('#dock [data-tab="materials"]');
  assert.equal(w.document.body.dataset.drawer, 'materials');
  click('#dock [data-tab="browse"]');
  click('#categories button:last-child');
  assert.equal(models().length, 23);
  assert.equal(q('#carousel [aria-pressed="true"]').dataset.model, 'duck');
  if (errors.length) throw errors[0];
  // Exercise the multi-pass orchestration separately from the WebGL-free DOM fallback.
  const previousWindow = globalThis.window,
    previousDocument = globalThis.document;
  try {
    globalThis.window = w;
    globalThis.Option = w.Option;
    globalThis.document = w.document;
    const { rendering } = await import('../studio/rendering.ts');
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(),
      lights = rig(scene),
      root = new T.Group();
    scene.add(root);
    root.add(new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial()));
    const passes = [];
    let target = null;
    const renderer = {
      shadowMap: {},
      extensions: { has: () => false },
      domElement: { width: 2000, height: 1000 },
      info: { render: { calls: 1 } },
      setRenderTarget(t) {
        target = t;
      },
      render(s, c) {
        passes.push([target?.width, c.layers.mask, !!s.overrideMaterial]);
      },
    };
    const run = rendering({ renderer, scene, camera, lights }, () => {});
    run(root, false);
    assert.deepEqual(passes, [
      [256, 8, true],
      [1280, 8, true],
      [undefined, 1, false],
      [undefined, 1, false],
    ]);
    passes.length = 0;
    run(root, true);
    assert.equal(passes.length, 1);
    assert.equal(renderer.shadowMap.enabled, false);
    renderer.render = () => {
      throw Error('capture');
    };
    assert.throws(() => run(root, false), /capture/);
    assert.equal(target, null);
    assert.equal(scene.overrideMaterial, null);
    assert.equal(renderer.shadowMap.enabled, true);
  } finally {
    delete globalThis.Option;
    globalThis.window = previousWindow;
    globalThis.document = previousDocument;
  }
  console.log('Offline editor DOM, history, storage, assembly and selection OK');
} finally {
  w.close();
}

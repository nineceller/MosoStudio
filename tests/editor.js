import assert from 'node:assert/strict';
import fs from 'node:fs';
import { JSDOM, VirtualConsole } from 'jsdom';
import { createHistory } from '../studio/history.ts';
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
  console.log('Offline editor DOM, history, storage, assembly and selection OK');
} finally {
  w.close();
}

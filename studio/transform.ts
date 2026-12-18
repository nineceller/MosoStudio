import { $ } from './dom.ts';
import type { TransformControls } from 'three/addons/controls/TransformControls.js';
export function bindTransform(
  tool: TransformControls,
  draw: () => void,
  select: (id: string) => void,
) {
  const modes = [...document.querySelectorAll<HTMLButtonElement>('[data-mode]')];
  for (const b of modes)
    b.onclick = () => {
      if (tool.dragging) return;
      const mode = b.dataset.mode;
      if (mode !== 'translate' && mode !== 'rotate' && mode !== 'scale') return;
      tool.setMode(mode);
      for (const m of modes) m.classList.toggle('on', m === b);
      $('space').disabled = tool.mode === 'scale';
      $('space').textContent =
        tool.mode === 'scale' || tool.space === 'local' ? '局部轴' : '世界轴';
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
  document.addEventListener('keydown', (e) => {
    if (
      (e.target instanceof Element && e.target.matches('input,select,textarea')) ||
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
}

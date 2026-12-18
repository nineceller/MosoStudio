import * as T from 'three';
import type { TransformControls } from 'three/addons/controls/TransformControls.js';
export function bindSelection(
  canvas: HTMLCanvasElement,
  camera: T.Camera,
  tool: TransformControls,
  root: () => T.Group,
  select: (id: string, face?: T.Object3D, index?: number) => void,
) {
  const ray = new T.Raycaster();
  let press: [number, number] | null = null;
  tool.addEventListener('dragging-changed', (e) => {
    if (e.value) press = null;
  });
  canvas.addEventListener('pointerdown', (e) => {
    press = !tool.dragging && e.button === 0 && e.isPrimary ? [e.clientX, e.clientY] : null;
  });
  canvas.addEventListener('pointercancel', () => {
    press = null;
    tool.pointerUp(new PointerEvent('pointerup', { button: 0 }));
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
    const result = ray.intersectObjects(
      root().children.filter((o) => o.visible),
      true,
    )[0];
    let hit: T.Object3D | null | undefined = result?.object;
    while (hit && hit.parent !== root()) hit = hit.parent;
    select(hit?.userData.partId, result?.object, result?.face?.materialIndex);
  });
}

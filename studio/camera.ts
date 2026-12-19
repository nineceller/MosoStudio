import * as T from 'three';
import type { createViewport } from './viewport.ts';
export function bindCamera(
  view: ReturnType<typeof createViewport>,
  bounds: () => { size: T.Vector3; center: T.Vector3 },
  ready: () => boolean,
  draw: () => void,
) {
  const { canvas, renderer, camera, orbit } = view;
  let angle = 0;
  orbit.addEventListener('change', draw);
  function fit(i = angle) {
    angle = i;
    const { size, center } = bounds();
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
    dir.normalize();
    const rotation = new T.Matrix4().lookAt(dir, new T.Vector3(), camera.up);
    const extent = (column: number) => {
      const axis = new T.Vector3().setFromMatrixColumn(rotation, column);
      return size.x * Math.abs(axis.x) + size.y * Math.abs(axis.y) + size.z * Math.abs(axis.z);
    };
    const distance =
      (Math.max(extent(0) / camera.aspect, extent(1)) * 0.61) /
        Math.tan(T.MathUtils.degToRad(camera.fov / 2)) +
      extent(2) * 0.5;
    camera.position.copy(center).addScaledVector(dir, distance);
    orbit.update();
    draw();
  }
  new ResizeObserver(() => {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
    renderer?.setSize(canvas.clientWidth, canvas.clientHeight, false);
    if (ready()) fit();
  }).observe(canvas);
  return fit;
}

import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { $ } from './dom.ts';
export function createViewport() {
  const canvas = document.querySelector('canvas')!,
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(38, 1, 0.001, 200),
    orbit = new OrbitControls(camera, canvas);
  let renderer: T.WebGLRenderer | undefined;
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
  return { canvas, scene, camera, orbit, renderer, sun, rim, lines };
}

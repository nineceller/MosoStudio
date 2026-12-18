import * as T from 'three';
import type { AssetDocument } from './library.ts';
import type { createViewport } from './viewport.ts';
import type { createMoso } from '../src/core.ts';
export function createThumbnail(
  view: ReturnType<typeof createViewport>,
  forge: ReturnType<typeof createMoso>,
  draw: () => void,
) {
  const { canvas, sun, rim, renderer } = view;
  const thumbs = new Map<string, string>();
  return function thumbnail(d: AssetDocument, img: HTMLImageElement) {
    if (!renderer) return;
    if (thumbs.has(d.token)) {
      img.src = thumbs.get(d.token)!;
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
        renderer.setViewport(
          0,
          0,
          side / renderer.getPixelRatio(),
          side / renderer.getPixelRatio(),
        );
        renderer.render(preview, cam);
        c.getContext('2d')!.drawImage(canvas, 0, canvas.height - side, side, side, 0, 0, 96, 96);
      } finally {
        renderer.setViewport(vp);
        draw();
      }
      img.src = c.toDataURL('image/webp', 0.82);
      img.hidden = false;
      thumbs.set(d.token, img.src);
      if (thumbs.size > 100) thumbs.delete(thumbs.keys().next().value!);
    } finally {
      model.dispose();
    }
  };
}

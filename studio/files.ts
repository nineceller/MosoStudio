import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { importGLB } from './glb.ts';
import { $, message } from './dom.ts';
import type { Instance, createMoso } from '../src/core.ts';
export function bindFiles(
  forge: ReturnType<typeof createMoso>,
  getAsset: () => Instance,
  getTitle: () => string,
  openDoc: (recipe: unknown, record: null, name: string, imported: boolean) => void,
) {
  function download(name: string, blob: Blob) {
    const a = document.createElement('a');
    a.download = name;
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }
  $('json').onclick = () =>
    download(
      getTitle() + '.moso.json',
      new Blob([JSON.stringify(getAsset().recipe, null, 2)], { type: 'application/json' }),
    );
  $('glb').onclick = async () => {
    const filename = getTitle() + '.glb';
    const copy = forge.build(getAsset().recipe);
    try {
      const buffer = await new GLTFExporter().parseAsync(copy.root, { binary: true });
      if (!(buffer instanceof ArrayBuffer)) throw Error('GLB 导出未返回二进制');
      download(filename, new Blob([buffer], { type: 'model/gltf-binary' }));
    } catch (e) {
      $('status').textContent = '导出失败：' + message(e);
    } finally {
      copy.dispose();
    }
  };
  $('load').onclick = () => $('file').click();
  $('file').onchange = async () => {
    const file = $('file').files?.[0];
    if (!file) return;
    try {
      if (file.size > 32 * 1024 * 1024) throw Error('文件超过 32 MiB');
      const glb = /\.glb$/i.test(file.name);
      const r = glb
        ? await importGLB(await file.arrayBuffer(), forge)
        : JSON.parse(await file.text());
      openDoc(r, null, file.name.replace(/\.(?:(?:moso\.|forge\.)?json|glb)$/i, ''), true);
    } catch (err) {
      $('status').textContent = '导入失败：' + message(err);
    } finally {
      $('file').value = '';
    }
  };
}

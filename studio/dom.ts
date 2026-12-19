interface Elements {
  categories: HTMLDivElement;
  carousel: HTMLDivElement;
  dock: HTMLDivElement;
  quality: HTMLDivElement;
  lighting: HTMLDivElement;
  materials: HTMLDivElement;
  load: HTMLElementTagNameMap['button'];
  file: HTMLElementTagNameMap['input'];
  save: HTMLElementTagNameMap['button'];
  json: HTMLElementTagNameMap['button'];
  glb: HTMLElementTagNameMap['button'];
  undo: HTMLElementTagNameMap['button'];
  redo: HTMLElementTagNameMap['button'];
  editTools: HTMLElementTagNameMap['div'];
  space: HTMLElementTagNameMap['button'];
  snap: HTMLElementTagNameMap['button'];
  doc: HTMLElementTagNameMap['span'];
  fit: HTMLElementTagNameMap['button'];
  focus: HTMLElementTagNameMap['button'];
  library: HTMLElementTagNameMap['div'];
  identity: HTMLElementTagNameMap['b'];
  saveAs: HTMLElementTagNameMap['button'];
  rename: HTMLElementTagNameMap['button'];
  versions: HTMLElementTagNameMap['select'];
  query: HTMLElementTagNameMap['input'];
  category: HTMLElementTagNameMap['select'];
  order: HTMLElementTagNameMap['select'];
  mine: HTMLElementTagNameMap['div'];
  count: HTMLElementTagNameMap['small'];
  search: HTMLElementTagNameMap['input'];
  items: HTMLElementTagNameMap['div'];
  tree: HTMLElementTagNameMap['div'];
  views: HTMLElementTagNameMap['nav'];
  wire: HTMLElementTagNameMap['button'];
  grid: HTMLElementTagNameMap['button'];
  hint: HTMLElementTagNameMap['div'];
  warn: HTMLElementTagNameMap['div'];
  meta: HTMLElementTagNameMap['div'];
  name: HTMLElementTagNameMap['h2'];
  reset: HTMLElementTagNameMap['button'];
  size: HTMLElementTagNameMap['small'];
  panel: HTMLElementTagNameMap['div'];
  piece: HTMLElementTagNameMap['select'];
  coords: HTMLElementTagNameMap['code'];
  zoomPart: HTMLElementTagNameMap['button'];
  restorePart: HTMLElementTagNameMap['button'];
  fields: HTMLElementTagNameMap['div'];
  parts: HTMLElementTagNameMap['small'];
  status: HTMLElementTagNameMap['span'];
  info: HTMLElementTagNameMap['span'];
}
export function $<K extends keyof Elements>(id: K): Elements[K] {
  const node = document.getElementById(id);
  if (!node) throw Error('缺少界面元素 ' + id);
  return node as Elements[K];
}
export function message(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

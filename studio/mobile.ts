import type { ModelId, createMoso } from '../src/core.ts';
import type { createThumbnail } from './thumbnail.ts';
import { $ } from './dom.ts';
export function mobile(
  forge: ReturnType<typeof createMoso>,
  thumbnail: ReturnType<typeof createThumbnail>,
  open: (id: ModelId) => void,
) {
  const categories = $('categories'),
    cards = $('carousel'),
    dock = $('dock');
  const previews =
    typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver(
          (entries) => {
            for (const e of entries) {
              if (!e.isIntersecting || !(e.target instanceof HTMLImageElement)) continue;
              const img = e.target;
              previews?.unobserve(img);
              const id = img.dataset.model as ModelId;
              requestAnimationFrame(() => {
                if (!img.isConnected) return;
                try {
                  thumbnail({ token: 'preview:' + id, recipe: forge.recipe(id) }, img);
                } catch {
                  img.hidden = true;
                }
              });
            }
          },
          { root: cards },
        );
  function drawer(name: string) {
    document.body.dataset.drawer = name;
    for (const b of dock.querySelectorAll('button'))
      b.setAttribute('aria-pressed', String(b.dataset.tab === name));
    const panel = document.querySelector<HTMLElement>(
      name === 'assets' ? 'main>aside:first-child' : 'main>aside:last-child',
    )!;
    panel.scrollTop = 0;
    if (name === 'light' || name === 'materials' || name === 'params') {
      const id = name === 'light' ? 'lighting' : name === 'params' ? 'fields' : 'materials';
      const d = $(id).closest('details');
      if (d) d.open = true;
    }
  }
  for (const b of dock.querySelectorAll('button'))
    b.onclick = () => {
      const k = b.dataset.tab!;
      drawer(k === document.body.dataset.drawer ? 'browse' : k);
    };
  let active = '';
  function mark(id: string) {
    active = id;
    for (const b of cards.querySelectorAll('button'))
      b.setAttribute('aria-pressed', String(b.dataset.model === id));
  }
  function category(tag: string) {
    previews?.disconnect();
    cards.replaceChildren();
    drawer('browse');
    for (const b of categories.querySelectorAll('button'))
      b.setAttribute('aria-pressed', String(b.textContent === tag));
    for (const [id, def] of forge.registry) {
      if (tag !== '全部' && tag !== (def.tag === '人物' || def.tag === '动物' ? def.tag : '其他'))
        continue;
      const b = document.createElement('button'),
        img = document.createElement('img');
      b.dataset.model = img.dataset.model = id;
      img.alt = '';
      img.width = img.height = 44;
      b.append(img, def.title);
      cards.append(b);
      previews?.observe(img);
      b.onclick = () => {
        open(id as ModelId);
        drawer('browse');
      };
    }
    cards.scrollLeft = 0;
    mark(active);
  }
  for (const tag of ['人物', '动物', '其他', '全部']) {
    const b = document.createElement('button');
    b.textContent = tag;
    b.onclick = () => category(tag);
    categories.append(b);
  }
  category('人物');
  return mark;
}

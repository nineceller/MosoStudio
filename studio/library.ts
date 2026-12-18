const prefix = 'moso:assets:1:';
import type { Asset } from '../src/types.ts';
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;
interface Snapshot {
  time: number;
  version: number;
  recipe: Asset;
}
export interface AssetDocument extends Snapshot {
  id: string;
  token: string;
  name: string;
  favorite: boolean;
  past: Snapshot[];
}
function record(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}
export function library(storage: Store, validate: (value: unknown) => Asset) {
  function snapshot(v: unknown): Snapshot {
    if (
      !record(v) ||
      typeof v.time !== 'number' ||
      !Number.isFinite(v.time) ||
      typeof v.version !== 'number' ||
      !Number.isInteger(v.version) ||
      v.version < 1
    )
      throw Error('版本记录损坏');
    return { time: v.time, version: v.version, recipe: validate(v.recipe) };
  }
  function read(id: string): AssetDocument {
    const d: unknown = JSON.parse(storage.getItem(prefix + id) ?? 'null');
    if (
      !record(d) ||
      d.id !== id ||
      typeof d.token !== 'string' ||
      typeof d.name !== 'string' ||
      !Array.isArray(d.past) ||
      d.past.length > 10
    )
      throw Error('资产不存在或记录损坏');
    return {
      ...snapshot(d),
      id,
      name: d.name,
      token: d.token,
      favorite: d.favorite === true,
      past: d.past.map(snapshot),
    };
  }
  function list() {
    const docs = [];
    let skipped = 0;
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (!k?.startsWith(prefix)) continue;
      try {
        docs.push(read(k.slice(prefix.length)));
      } catch {
        skipped++;
      }
    }
    return { docs: docs.sort((a, b) => b.time - a.time), skipped };
  }
  function save(base: AssetDocument | null, name: string, input: Asset): AssetDocument {
    name = name.trim();
    if (!name || name.length > 64) throw Error('名称须为 1–64 个字符');
    const recipe = validate(input),
      old = base && read(base.id);
    if (old && old.token !== base?.token) throw Error('资产已在其他窗口更改，请另存为');
    const changed = !old || JSON.stringify(old.recipe) !== JSON.stringify(recipe);
    const past = old?.past.slice() ?? [];
    if (old && changed) past.unshift({ time: old.time, version: old.version, recipe: old.recipe });
    const doc = {
      id: old?.id ?? crypto.randomUUID(),
      token: crypto.randomUUID(),
      favorite: !!old?.favorite,
      name,
      recipe,
      time: Date.now(),
      version: (old?.version ?? 0) + Number(changed),
      past: past.slice(0, 10),
    };
    storage.setItem(prefix + doc.id, JSON.stringify(doc));
    return doc;
  }
  function favorite(id: string) {
    const d = read(id);
    d.favorite = !d.favorite;
    storage.setItem(prefix + id, JSON.stringify(d));
    return d.favorite;
  }
  function remove(d: AssetDocument) {
    if (read(d.id).token !== d.token) throw Error('资产已更改，请刷新后重试');
    storage.removeItem(prefix + d.id);
  }
  return { read, list, save, favorite, remove };
}

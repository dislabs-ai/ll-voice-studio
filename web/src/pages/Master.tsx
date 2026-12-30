import { useEffect, useState } from 'react';
import { api } from '../api.ts';
import type { Lang, Text } from '../ui.ts';

type Item = { code: string; name: string; children: number };
const SCHEMES = ['topic', 'format', 'service', 'platform', 'ratio'] as const;

export function Master({ t, lang }: { t: Text; lang: Lang }) {
  const [scheme, setScheme] = useState<(typeof SCHEMES)[number]>('topic');
  const [path, setPath] = useState<string[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const parent = path.at(-1);
  useEffect(() => {
    let stale = false;
    const q = new URLSearchParams({ scheme, lang, ...(parent && { parent }) });
    api<Item[]>(`/api/master?${q}`).then((r) => { if (!stale) setItems(r); }).catch(() => setItems([]));
    return () => { stale = true; };
  }, [scheme, lang, parent]);

  return (
    <section className="space-y-3">
      <h1 className="text-2xl font-bold">{t.master}</h1>
      <div className="flex flex-wrap gap-2">
        {SCHEMES.map((s) => (
          <button key={s} aria-pressed={s === scheme} onClick={() => { setScheme(s); setPath([]); }}
            className="rounded-full border border-slate-300 px-3 py-1 text-sm aria-pressed:border-teal-800 aria-pressed:bg-teal-800 aria-pressed:text-white">{t[s]}</button>
        ))}
        {path.length > 0 && <button onClick={() => setPath(path.slice(0, -1))} className="px-2 text-sm underline">← {t.back}</button>}
      </div>
      <ul className="grid grid-cols-2 gap-2 md:grid-cols-3">
        {items.map((i) => (
          <li key={i.code}>
            {i.children > 0 ? (
              <button onClick={() => setPath([...path, i.code])}
                className="flex w-full cursor-pointer justify-between rounded-lg border border-slate-300 bg-white px-3 py-2 text-left text-sm hover:border-teal-700">
                <span>{i.name}</span><span className="text-teal-800">{i.children} ›</span>
              </button>
            ) : <span className="block px-3 py-2 text-sm text-slate-600">{i.name}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

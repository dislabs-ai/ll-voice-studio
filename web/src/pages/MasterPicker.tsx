import { useEffect, useState } from 'react';
import { api } from '../api.ts';
import type { Lang, Text } from '../ui.ts';

export type Picked = { scheme: string; code: string; name: string };
type Item = { code: string; name: string; children: number };
const SCHEMES = ['format', 'platform', 'ratio', 'service', 'topic'] as const;
const chip = 'cursor-pointer rounded-full border border-slate-300 bg-white px-3 py-1 text-sm hover:border-teal-700 aria-pressed:border-teal-800 aria-pressed:bg-teal-800 aria-pressed:text-white';

function Options({ scheme, parent, lang, picked, toggle, onOpen }: {
  scheme: string; parent?: string; lang: Lang; picked: Picked[]; toggle: (p: Picked) => void; onOpen?: (i: Item) => void;
}) {
  const [items, setItems] = useState<Item[]>([]);
  useEffect(() => {
    let stale = false;
    api<Item[]>(`/api/master?${new URLSearchParams({ scheme, lang, ...(parent && { parent }) })}`).then((r) => { if (!stale) setItems(r); }).catch(() => {});
    return () => { stale = true; };
  }, [scheme, parent, lang]);
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((i) => (
        <span key={i.code} className="inline-flex items-center">
          <button type="button" className={chip} aria-pressed={picked.some((p) => p.scheme === scheme && p.code === i.code)}
            onClick={() => toggle({ scheme, code: i.code, name: i.name })}>{i.name}</button>
          {onOpen && i.children > 0 && (
            <button type="button" onClick={() => onOpen(i)} className="cursor-pointer px-1 text-sm text-teal-800" aria-label={`${i.name} ›`}>{i.children} ›</button>
          )}
        </span>
      ))}
    </div>
  );
}

export function MasterPicker({ t, lang, picked, onChange }: { t: Text; lang: Lang; picked: Picked[]; onChange: (p: Picked[]) => void }) {
  const [open, setOpen] = useState<Item>();
  const toggle = (p: Picked) => {
    const same = (x: Picked) => x.scheme === p.scheme && x.code === p.code;
    onChange(picked.some(same) ? picked.filter((x) => !same(x)) : [...picked, p]);
  };
  return (
    <fieldset className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
      <legend className="px-1 text-sm text-slate-500">{t.master}</legend>
      {SCHEMES.map((scheme) => {
        const chosen = picked.filter((p) => p.scheme === scheme);
        return (
          <div key={scheme} className="space-y-2">
            <p className="text-sm font-semibold">{t[scheme]} <span className="font-normal text-slate-500">· {chosen.length ? `${t.picked} ${chosen.length}` : t.none2}</span></p>
            <Options scheme={scheme} lang={lang} picked={picked} toggle={toggle} onOpen={scheme === 'topic' ? setOpen : undefined} />
            {scheme === 'topic' && open && (
              <div className="space-y-2 rounded-lg bg-slate-50 p-3">
                <p className="text-sm font-medium">{t.subtopics}: {open.name}</p>
                <Options scheme="topic" parent={open.code} lang={lang} picked={picked} toggle={toggle} />
              </div>
            )}
          </div>
        );
      })}
    </fieldset>
  );
}

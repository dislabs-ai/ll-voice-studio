import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api } from '../api.ts';
import { errorText, input, primary, type Text } from '../ui.ts';
import { coverUrl } from './Cover.tsx';

type Project = { id: number; slug: string; name: string; cover: string | null };

export function Projects({ t }: { t: Text }) {
  const [list, setList] = useState<Project[]>([]);
  const [error, setError] = useState('');
  const load = useCallback(() => api<Project[]>('/api/projects').then(setList), []);
  useEffect(() => { load().catch((e) => setError(errorText(t, e))); }, [load, t]);

  async function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    try {
      await api('/api/projects', Object.fromEntries(new FormData(form)));
      form.reset();
      setError('');
      await load();
    } catch (err) { setError(errorText(t, err as Error)); }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t.projects}</h1>
      {list.length === 0 && <p className="text-slate-500">{t.empty}</p>}
      <ul className="grid gap-3 md:grid-cols-2">
        {list.map((p) => (
          <li key={p.id} className="flex items-stretch gap-2">
            <a href={`#/projects/${p.slug}`} className="flex flex-1 items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-teal-700">
              {p.cover
                ? <img src={coverUrl(p.slug, p.cover)} alt="" className="size-20 shrink-0 rounded-lg object-cover" />
                : <span aria-hidden className="flex size-20 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-2xl font-bold text-teal-800">{[...p.name][0]}</span>}
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{p.name}</span>
                <span className="text-sm text-slate-500">{p.slug}</span>
              </span>
              <span aria-hidden className="text-2xl text-teal-800">›</span>
            </a>
            <a href={`#/projects/${p.slug}/edit`} aria-label={`${t.edit} ${p.name}`} title={t.edit}
              className="flex items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-teal-800 shadow-sm hover:border-teal-700">✎ {t.edit}</a>
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="flex flex-wrap gap-2 border-t border-slate-200 pt-6">
        <input name="name" required placeholder={t.name} aria-label={t.name} className={`${input} min-w-64 flex-1`} />
        <input name="slug" required pattern="[a-z0-9][a-z0-9\-]{0,39}" placeholder={t.slug} aria-label={t.slug} className={input} />
        <button className={primary}>{t.newProject}</button>
      </form>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
        <h2 className="font-semibold">{t.roadmap}</h2>
        <img src="/roadmap.jpg" alt={t.roadmapAlt} className="w-full rounded-lg border border-slate-200" />
        <p className="text-sm text-slate-600">{t.roadmapHint}</p>
      </section>
    </div>
  );
}

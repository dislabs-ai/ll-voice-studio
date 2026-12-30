import { useEffect, useState } from 'react';
import { api } from '../api.ts';
import { button, errorText, type Lang, type Text } from '../ui.ts';
import { NewEpisode } from './NewEpisode.tsx';
import { coverUrl } from './Cover.tsx';

type Episode = { id: number; no: number; story: string; storyTitle: string; total: number; voiced: number; approved: number };

type Picked = { scheme: string; code: string; name: string };

export function Project({ t, slug, lang }: { t: Text; slug: string; lang: Lang }) {
  const [data, setData] = useState<{ name: string; cover: string | null; episodes: Episode[]; master: Picked[]; stories: { id: number; title: string }[] }>();
  const [error, setError] = useState('');
  useEffect(() => { api<{ name: string; cover: string | null; episodes: Episode[]; master: Picked[]; stories: { id: number; title: string }[] }>(`/api/projects/${slug}?lang=${lang}`).then(setData).catch((e) => setError(errorText(t, e))); }, [slug, t, lang]);
  if (error) return <p role="alert" className="text-red-700">{error}</p>;
  if (!data) return null;

  return (
    <div className="space-y-5">
      <a href="#/" className="text-sm text-teal-800 hover:underline">← {t.projects}</a>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-3">
          {data.cover && <img src={coverUrl(slug, data.cover)} alt="" className="size-20 rounded-lg object-cover" />}
          <h1 className="text-2xl font-bold">{data.name}</h1>
        </span>
        <a href={`#/projects/${slug}/edit`} className={button}>✎ {t.edit}</a>
      </div>
      {data.master.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {data.master.map((m) => <li key={`${m.scheme}:${m.code}`} className="rounded-full bg-teal-50 px-3 py-1 text-xs text-teal-900">{m.name}</li>)}
        </ul>
      )}
      <h2 className="font-semibold text-slate-600">{t.episodes}</h2>
      {data.episodes.length === 0 && <p className="text-slate-500">{t.noEpisodes}</p>}
      <NewEpisode t={t} slug={slug} stories={data.stories} episodes={data.episodes} />
      <ul className="space-y-3">
        {data.episodes.map((e) => (
          <li key={e.id}>
            <a href={`#/episodes/${e.id}`} className="block rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-teal-700">
              <div className="flex items-center justify-between">
                <span className="font-semibold">{e.storyTitle} · {t.episode} {e.no}</span>
                <span aria-hidden className="text-2xl text-teal-800">›</span>
              </div>
              <p className="text-sm text-slate-500">{e.voiced}/{e.total} {t.segments} · {t.approved} {e.approved}</p>
              <progress value={e.approved} max={e.total || 1} className="mt-2 h-2 w-full accent-teal-800" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

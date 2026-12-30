import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../api.ts';
import { button, errorText, input, primary, type Lang, type Text } from '../ui.ts';
import { MasterPicker, type Picked } from './MasterPicker.tsx';
import { CoverField } from './Cover.tsx';

type Story = { id: number; code: string; title: string; synopsis: string };
type Data = { slug: string; name: string; stories: Story[]; master: Picked[]; cover: string | null };

export function ProjectEdit({ t, slug, lang }: { t: Text; slug: string; lang: Lang }) {
  const [data, setData] = useState<Data>();
  const [error, setError] = useState('');
  const [picked, setPicked] = useState<Picked[]>([]);
  useEffect(() => { api<Data>(`/api/projects/${slug}?lang=${lang}`).then((d) => { setData(d); setPicked(d.master); }).catch((e) => setError(errorText(t, e))); }, [slug, t, lang]);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try {
      const saved = await api<{ slug: string }>(`/api/projects/${slug}`, {
        name: form.get('name'), slug: form.get('slug'),
        master: picked.map(({ scheme, code }) => ({ scheme, code })),
        stories: data!.stories.map((s) => ({ id: s.id, title: form.get(`title-${s.id}`), synopsis: form.get(`synopsis-${s.id}`) })),
      });
      location.hash = `#/projects/${saved.slug}`;
    } catch (err) { setError(errorText(t, err as Error)); }
  }

  if (!data) return error ? <p role="alert" className="text-red-700">{error}</p> : null;
  const label = 'block space-y-1 text-sm font-medium';
  const field = `${input} w-full font-normal`;

  return (
    <form onSubmit={save} className="space-y-5">
      <h1 className="text-2xl font-bold">{t.editProject}</h1>
      <CoverField t={t} slug={slug} initial={data.cover} />
      <label className={label}>{t.name}<input name="name" required maxLength={120} defaultValue={data.name} className={field} /></label>
      <label className={label}>{t.slug}
        <input name="slug" required pattern="[a-z0-9][a-z0-9\-]{0,39}" defaultValue={data.slug} className={field} />
        <span className="block font-normal text-slate-500">{t.slugHint}</span>
      </label>
      {data.stories.map((s) => (
        <fieldset key={s.id} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
          <legend className="px-1 text-sm text-slate-500">{s.code}</legend>
          <label className={label}>{t.storyTitle}<input name={`title-${s.id}`} required maxLength={200} defaultValue={s.title} className={field} /></label>
          <label className={label}>{t.synopsis}<textarea name={`synopsis-${s.id}`} rows={5} maxLength={5000} defaultValue={s.synopsis} className={field} /></label>
        </fieldset>
      ))}
      <MasterPicker t={t} lang={lang} picked={picked} onChange={setPicked} />
      <div className="sticky bottom-0 flex gap-2 border-t border-slate-200 bg-slate-50 py-3">
        <button className={primary}>{t.save}</button>
        <a href={`#/projects/${slug}`} className={button}>{t.cancel}</a>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </form>
  );
}

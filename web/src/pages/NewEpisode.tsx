import { useState, type FormEvent } from 'react';
import { api } from '../api.ts';
import { button, errorText, input, primary, type Text } from '../ui.ts';

export function NewEpisode({ t, slug, stories, episodes }: {
  t: Text; slug: string; stories: { id: number; title: string }[]; episodes: { no: number }[];
}) {
  const [open, setOpen] = useState(false);
  const [story, setStory] = useState(String(stories[0]?.id ?? ''));
  const [error, setError] = useState('');
  const label = 'block space-y-1 text-sm font-medium';
  const field = `${input} w-full font-normal`;

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try {
      const saved = await api<{ episode: number }>(`/api/projects/${slug}/episodes`, {
        story: story ? Number(story) : null, title: form.get('title') ?? '', no: Number(form.get('no')), script: form.get('script'),
      });
      location.hash = `#/episodes/${saved.episode}`;
    } catch (err) {
      setError((err as Error).message === 'duplicate' ? t.duplicateEpisode : errorText(t, err as Error));
    }
  }

  if (!open) return <button type="button" className={primary} onClick={() => setOpen(true)}>＋ {t.newEpisode}</button>;
  return (
    <form onSubmit={save} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <label className={label}>{t.story}
        <select value={story} onChange={(e) => setStory(e.target.value)} className={field}>
          {stories.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          <option value="">＋ {t.newStory}</option>
        </select>
      </label>
      {!story && <label className={label}>{t.storyTitle}<input name="title" required maxLength={200} className={field} /></label>}
      <label className={label}>{t.episodeNo}<input name="no" type="number" min={1} max={9999} required defaultValue={Math.max(0, ...episodes.map((e) => e.no)) + 1} className={field} /></label>
      <label className={label}>{t.script}
        <textarea name="script" required rows={10} className={field} />
        <span className="block font-normal text-slate-500">{t.scriptHint}</span>
      </label>
      <div className="flex gap-2">
        <button className={primary}>{t.create}</button>
        <button type="button" className={button} onClick={() => setOpen(false)}>{t.cancel}</button>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </form>
  );
}

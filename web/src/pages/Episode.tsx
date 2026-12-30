import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.ts';
import { button, errorText, input, primary, type Text } from '../ui.ts';
import { Takes, VoiceSelect, type Voice } from './Voices.tsx';

type Status = 'waiting' | 'approved' | 'fix';
type Segment = { id: number; no: number; scene: number | null; text: string; status: Status; note: string; pauseMs: number; assetId: number | null; seconds: number | null };
type Data = { no: number; project: string; storyTitle: string; narrator: string | null; segments: Segment[] };
type Job = { id: number; status: string; episode: number; episodeNo: number };
const FILTERS = ['all', 'waiting', 'fix', 'approved'] as const;
const TAG: Record<Status, string> = { waiting: 'bg-slate-100 text-slate-600', approved: 'bg-emerald-100 text-emerald-800', fix: 'bg-amber-100 text-amber-900' };
const pad = (n: number) => String(n).padStart(3, '0');

export function Episode({ t, id }: { t: Text; id: string }) {
  const [data, setData] = useState<Data>();
  const [current, setCurrent] = useState<number>();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all');
  const [playing, setPlaying] = useState(false);
  const [auto, setAuto] = useState(true);
  const [error, setError] = useState('');
  const [voices, setVoices] = useState<Voice[]>([]);
  const [voiceAll, setVoiceAll] = useState<{ active: boolean; total: number; done: number }>({ active: false, total: 0, done: 0 });
  const audio = useRef<HTMLAudioElement>(null);
  const gap = useRef<number>(undefined);

  useEffect(() => {
    api<Data>(`/api/episodes/${id}`).then((d) => {
      setData(d);
      setCurrent((d.segments.find((s) => s.status !== 'approved') ?? d.segments[0])?.id);
    }).catch((e) => setError(errorText(t, e)));
    api<Voice[]>('/api/voices').then(setVoices).catch((e) => setError(errorText(t, e)));
    return () => clearTimeout(gap.current);
  }, [id, t]);

  const all = data?.segments ?? [];
  // ท่อนที่เลือกอยู่ยังแสดงต่อ แม้สถานะเพิ่งเปลี่ยนจนหลุดตัวกรอง
  const shown = all.filter((s) => filter === 'all' || s.status === filter || s.id === current);
  const seg = all.find((s) => s.id === current);

  const play = useCallback((s: Segment) => {
    clearTimeout(gap.current);
    setCurrent(s.id);
    setError('');
    const el = audio.current;
    if (!el) return;
    if (!s.assetId) { el.pause(); return; }
    el.src = `/api/assets/${s.assetId}`;
    el.play().catch(() => {});
    document.getElementById(`seg-${s.id}`)?.scrollIntoView({ block: 'nearest' });
  }, []);

  const step = (d: number) => {
    const next = shown[shown.findIndex((s) => s.id === current) + d];
    if (next) play(next);
  };
  const toggle = () => {
    const el = audio.current;
    if (!el || !seg) return;
    clearTimeout(gap.current);
    if (!el.paused) el.pause();
    else if (el.src.endsWith(`/api/assets/${seg.assetId}`) && !el.ended) el.play().catch(() => {});
    else play(seg);
  };

  const update = useCallback((segment: number, change: Partial<Segment>) => {
    setData((d) => d && { ...d, segments: d.segments.map((x) => (x.id === segment ? { ...x, ...change } : x)) });
  }, []);
  const listen = (src: string) => {
    clearTimeout(gap.current);
    const el = audio.current;
    if (!el) return;
    el.src = src;
    el.play().catch(() => setError(t.noSample));
  };
  async function narrate(profile: string) {
    try {
      await api(`/api/episodes/${id}/voice`, { profile });
      setData((d) => d && { ...d, narrator: profile });
      setError('');
    } catch (e) { setError(errorText(t, e as Error)); }
  }

  async function approveAll(count: number) {
    if (!confirm(t.approveAllAsk.replace('{n}', String(count)))) return;
    try {
      await api(`/api/episodes/${id}/approve`, {});
      setData(await api<Data>(`/api/episodes/${id}`));
      setError('');
    } catch (e) { setError(errorText(t, e as Error)); }
  }

  async function voiceAllEpisode(profile: string) {
    try {
      const r = await api<{ queued: number }>(`/api/episodes/${id}/voice-all`, { profile });
      setVoiceAll({ active: true, total: r.queued, done: 0 });
      setError('');
    } catch (e) { setError(errorText(t, e as Error)); }
  }

  async function stopVoice() {
    try {
      await api(`/api/jobs/stop`, {});
      setVoiceAll({ active: false, total: 0, done: 0 });
      setError('');
    } catch (e) { setError(errorText(t, e as Error)); }
  }

  useEffect(() => {
    if (!voiceAll.active) return;
    let timer: number | undefined;
    async function poll() {
      try {
        const jobs = await api<Job[]>(`/api/jobs`);
        const epJobs = jobs.filter((j) => j.episode === Number(id));
        const active = epJobs.filter((j) => j.status === 'queued' || j.status === 'running').length;
        setVoiceAll((prev) => ({ ...prev, done: prev.total - active }));
        if (active === 0) {
          setVoiceAll({ active: false, total: 0, done: 0 });
          const d = await api<Data>(`/api/episodes/${id}`);
          setData(d);
        }
      } catch {}
      if (voiceAll.active) timer = window.setTimeout(poll, 3000);
    }
    void poll();
    return () => { if (timer) clearTimeout(timer); };
  }, [voiceAll.active, id]);

  async function mark(s: Segment, status: Status, note?: string) {
    try {
      const r = await api<{ status: Status; note: string }>(`/api/segments/${s.id}`, { status, note });
      setData((d) => d && { ...d, segments: d.segments.map((x) => (x.id === s.id ? { ...x, ...r } : x)) });
      setError('');
      if (status === 'approved') {
        const next = shown[shown.findIndex((x) => x.id === s.id) + 1];
        if (next) play(next);
      }
    } catch (e) { setError(errorText(t, e as Error)); }
  }

  if (!data) return error ? <p role="alert" className="text-red-700">{error}</p> : null;
  const approved = all.filter((s) => s.status === 'approved').length;
  const ready = all.filter((s) => s.status === 'waiting' && s.assetId).length;

  return (
    <div className="space-y-4 pb-24">
      <a href={`#/projects/${data.project}`} className="text-sm text-teal-800 hover:underline">← {data.storyTitle}</a>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-bold">{t.episode} {data.no}</h1>
        <span className="flex items-center gap-3">
          <span className="text-sm text-slate-500">{t.approved} {approved}/{all.length}</span>
          <button type="button" disabled={!ready} onClick={() => approveAll(ready)} className={primary}>✓ {t.approveAll} ({ready})</button>
        </span>
      </div>
      {data.narrator && (
        <div className="flex flex-wrap gap-2">
          {voiceAll.active ? (
            <>
              <span className="text-sm text-slate-500">{t.voiceProgress.replace('{done}', String(voiceAll.done)).replace('{total}', String(voiceAll.total))}</span>
              <button type="button" onClick={stopVoice} className={button}>{t.stopVoice}</button>
            </>
          ) : (
            <button type="button" onClick={() => voiceAllEpisode(data.narrator!)} className={primary}>{t.voiceAll}</button>
          )}
        </div>
      )}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <VoiceSelect t={t} label={t.narrator} voices={voices} value={data.narrator ?? ''} onChange={narrate} onSample={listen} />
      </div>
      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button key={f} onClick={() => setFilter(f)} aria-pressed={f === filter}
            className="cursor-pointer rounded-full border border-slate-300 bg-white px-4 py-1.5 text-sm aria-pressed:border-teal-800 aria-pressed:bg-teal-800 aria-pressed:text-white">
            {t[f]} {f === 'all' ? all.length : all.filter((s) => s.status === f).length}
          </button>
        ))}
      </div>
      {shown.length === 0 && <p className="text-slate-500">{t.none}</p>}
      <ol className="space-y-2">
        {shown.map((s, i) => (
          <li key={s.id} id={`seg-${s.id}`}>
            {s.scene !== null && s.scene !== shown[i - 1]?.scene && <p className="pt-3 pb-2 text-sm font-semibold text-slate-500">{t.scene} {s.scene}</p>}
            <div className={`rounded-xl border bg-white ${s.id === current ? 'border-teal-700 shadow-md' : 'border-slate-200'}`}>
              <button onClick={() => play(s)} className="flex w-full cursor-pointer items-start gap-3 p-4 text-left">
                <span className="text-sm font-semibold text-teal-800">{pad(s.no)}</span>
                <span className="flex-1 leading-relaxed">{s.text}</span>
                <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs ${TAG[s.status]}`}>{t[s.status]}</span>
              </button>
              {s.id === current && (
                <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 p-4">
                  {s.status === 'approved'
                    ? <button onClick={() => mark(s, 'waiting')} className={button}>{t.undo}</button>
                    : <button onClick={() => mark(s, 'approved')} disabled={!s.assetId} className={primary}>✓ {t.approve}</button>}
                  <button onClick={() => mark(s, s.status === 'fix' ? 'waiting' : 'fix')} className={button}>{s.status === 'fix' ? t.undo : t.needFix}</button>
                  <form className="flex min-w-60 flex-1 gap-2" onSubmit={(e) => { e.preventDefault(); void mark(s, s.status, String(new FormData(e.currentTarget).get('note'))); }}>
                    <input name="note" defaultValue={s.note} placeholder={t.note} aria-label={t.note} className={`${input} flex-1`} />
                    <button className={button}>{t.save}</button>
                  </form>
                  <Takes t={t} segment={s.id} voices={voices} narrator={data.narrator ?? ''} listen={listen} update={update} />
                </div>
              )}
            </div>
          </li>
        ))}
      </ol>
      <div className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white p-3 md:left-56">
        <div className="mx-auto flex max-w-3xl items-center justify-center gap-3">
          <button onClick={() => step(-1)} className={button} aria-label="previous">◀</button>
          <button onClick={toggle} disabled={!seg?.assetId} className={`${primary} w-28`}>{playing ? t.pause : t.play}</button>
          <button onClick={() => step(1)} className={button} aria-label="next">▶</button>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} /> {t.auto}</label>
          {error && <span role="alert" className="text-sm text-red-700">{error}</span>}
        </div>
        <audio ref={audio} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
          onEnded={(e) => { if (auto && seg && e.currentTarget.src.endsWith(`/api/assets/${seg.assetId}`)) gap.current = window.setTimeout(() => step(1), seg.pauseMs); }} />
      </div>
    </div>
  );
}

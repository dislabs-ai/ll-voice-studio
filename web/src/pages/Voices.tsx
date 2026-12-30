import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.ts';
import { button, errorText, input, primary, type Text } from '../ui.ts';

export type Voice = { id: string; name: string; language: string };
type Take = { id: number; voice: string; assetId: number; seconds: number; heard: string | null; current: number };
type State = { takes: Take[]; pending: number; error: string | null };

export function VoiceSelect({ t, label, voices, value, onChange, onSample }:
  { t: Text; label: string; voices: Voice[]; value: string; onChange: (id: string) => void; onSample: (src: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2 text-sm font-medium">{label}
        <select value={value} onChange={(e) => onChange(e.target.value)} className={input}>
          <option value="" disabled>{t.choose}</option>
          {voices.map((v) => <option key={v.id} value={v.id}>{v.name}{v.language === 'Thai' ? '' : ` (${v.language})`}</option>)}
        </select>
      </label>
      <button type="button" disabled={!value} onClick={() => onSample(`/api/voices/${encodeURIComponent(value)}/sample`)} className={button}>▶ {t.sample}</button>
    </div>
  );
}

export function Takes({ t, segment, voices, narrator, listen, update }: {
  t: Text; segment: number; voices: Voice[]; narrator: string; listen: (src: string) => void;
  update: (segment: number, change: { status?: 'waiting'; assetId: number; seconds: number }) => void;
}) {
  const [picked, setPicked] = useState('');
  const [state, setState] = useState<State>({ takes: [], pending: 0, error: null });
  const [error, setError] = useState('');
  const voice = picked || narrator;
  const load = useCallback(() => api<State>(`/api/segments/${segment}/takes`).then((s) => {
    setState(s);
    const current = s.takes.find((x) => x.current);
    if (current) update(segment, { assetId: current.assetId, seconds: current.seconds });
  }).catch((e) => setError(errorText(t, e))), [segment, t, update]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!state.pending) return;
    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, [state.pending, load]);

  const act = async (fn: () => Promise<void>) => {
    try { setError(''); await fn(); await load(); } catch (e) { setError(errorText(t, e as Error)); }
  };

  return (
    <div className="w-full space-y-3 border-t border-slate-100 pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <VoiceSelect t={t} label={t.voiceWith} voices={voices} value={voice} onChange={setPicked} onSample={listen} />
        <button type="button" disabled={!voice} className={primary} onClick={() => act(async () => {
          if ('Notification' in window && Notification.permission === 'default') void Notification.requestPermission();
          await api(`/api/segments/${segment}/voice`, { profile: voice });
        })}>{t.generate}</button>
        {state.pending > 0 && <span role="status" className="animate-pulse text-sm text-teal-800">{t.generating} ({state.pending})</span>}
      </div>
      <p className="text-sm font-medium text-slate-500">{t.takes} ({state.takes.length})</p>
      <ul className="space-y-2">
        {state.takes.map((take) => (
          <li key={take.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-2 text-sm">
            <button type="button" className={button} onClick={() => listen(`/api/assets/${take.assetId}`)}>▶ {t.listenTake}</button>
            <span className="flex-1">
              <strong>{take.voice}</strong> · {take.seconds}s
              {take.heard && <span className="block text-slate-500">{t.heard}: {take.heard}</span>}
            </span>
            {take.current
              ? <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs text-emerald-800">{t.using}</span>
              : <button type="button" className={button} onClick={() => act(async () => {
                  update(segment, await api(`/api/segments/${segment}/take`, { take: take.id }));
                })}>{t.use}</button>}
          </li>
        ))}
      </ul>
      {(error || state.error) && <p role="alert" className="text-sm text-red-700">{error || state.error}</p>}
    </div>
  );
}

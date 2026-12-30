import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.ts';
import { button, errorText, primary, type Text } from '../ui.ts';

type Check = { id: 'ffmpeg' | 'ffprobe' | 'voicestudio' | 'voices' | 'disk'; ok: boolean; detail: string };
type System = { platform: string; dataDir: string; checks: Check[] };
const VOICESTUDIO = 'https://github.com/debpalash/VoiceStudio/releases/latest';

function fix(t: Text, id: Check['id'], win: boolean) {
  if (id === 'ffmpeg' || id === 'ffprobe') return { steps: win ? t.fix_ffmpeg_win : t.fix_ffmpeg_mac, command: win ? 'winget install Gyan.FFmpeg' : 'brew install ffmpeg', link: '' };
  if (id === 'voicestudio') return { steps: t.fix_voicestudio, command: '', link: VOICESTUDIO };
  return { steps: id === 'voices' ? t.fix_voices : t.fix_disk, command: '', link: '' };
}

// ข้อความสำหรับวางให้ผู้ช่วย AI ที่รันคำสั่งในเครื่องได้ ให้ถามก่อนติดตั้งเสมอ
function prompt(t: Text, id: Check['id'], win: boolean) {
  const f = fix(t, id, win);
  return [`${t[`check_${id}`]} — ${win ? 'Windows' : 'macOS'}`, f.steps, f.command && `> ${f.command}`, f.link,
    'Please check what is already installed, explain each step, ask me before installing or deleting anything, then verify it works.']
    .filter(Boolean).join('\n');
}

export function Settings({ t }: { t: Text }) {
  const [data, setData] = useState<System>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');

  const load = useCallback(async () => {
    setBusy(true);
    try { setData(await api<System>('/api/system')); setError(''); } catch (e) { setError(errorText(t, e as Error)); }
    setBusy(false);
  }, [t]);
  useEffect(() => { void load(); }, [load]);

  const copy = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(key);
  };
  const missing = data?.checks.filter((c) => !c.ok).length ?? 0;
  const win = data?.platform === 'win32';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">{t.settings}</h1>
        <button type="button" onClick={load} disabled={busy} className={primary}>{busy ? t.checking : t.recheck}</button>
      </div>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {data && (
        <>
          <p className={`rounded-xl p-4 font-semibold ${missing ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-800'}`}>
            {missing ? t.missing.replace('{n}', String(missing)) : t.ready}
          </p>
          <ul className="space-y-3">
            {data.checks.map((c) => {
              const f = fix(t, c.id, win);
              return (
                <li key={c.id} className="rounded-xl border border-slate-200 bg-white p-4">
                  <div className="flex items-center gap-3">
                    <span className={`text-lg font-bold ${c.ok ? 'text-emerald-700' : 'text-red-700'}`}>{c.ok ? '✓' : '✕'}</span>
                    <span className="flex-1 font-medium">{t[`check_${c.id}`]}</span>
                    <span className="text-sm text-slate-500">{c.detail}</span>
                  </div>
                  {!c.ok && (
                    <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-sm">
                      <p><strong>{t.howTo}:</strong> {f.steps}</p>
                      {f.command && (
                        <div className="flex items-center gap-2">
                          <code className="flex-1 rounded-lg bg-slate-900 px-3 py-2 text-slate-100">{f.command}</code>
                          <button type="button" className={button} onClick={() => copy(c.id, f.command)}>{copied === c.id ? t.copied : t.copy}</button>
                        </div>
                      )}
                      {f.link && <p><a href={f.link} target="_blank" rel="noreferrer" className="text-teal-800 underline">{t.download}</a></p>}
                      <button type="button" className={button} onClick={() => copy(`ai-${c.id}`, prompt(t, c.id, win))}>{copied === `ai-${c.id}` ? t.copied : t.askAi}</button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="text-sm break-all text-slate-500">{t.dataDir}: {data.dataDir}</p>
        </>
      )}
    </div>
  );
}

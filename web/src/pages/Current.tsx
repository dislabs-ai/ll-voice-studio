import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { api } from '../api.ts';
import { button, errorText, input, primary, type Text } from '../ui.ts';

type Client = { name: string; version: string; calls: number; lastTool: string | null; lastSeen: string; blocked: number };
type Data = { engine: { url: string; fallback: string; ok: boolean; voices: number }; mcp: { enabled: boolean; clients: Client[] } };

// ชื่อที่แต่ละโปรแกรมรายงานมา -> ชื่อที่คนรู้จัก ไม่ตรงข้อไหนแสดงชื่อดิบ
const KNOWN: [string, RegExp][] = [
  ['Claude Code', /claude[- ]?code/i], ['Claude Desktop', /claude/i], ['Cursor', /cursor/i],
  ['VS Code', /visual studio code|vscode/i], ['Gemini CLI', /gemini/i], ['Codex CLI', /codex/i],
];
const known = (name: string) => KNOWN.find(([, re]) => re.test(name))?.[0];

export function Current({ t }: { t: Text }) {
  const [data, setData] = useState<Data>();
  const [url, setUrl] = useState<string>();
  const [error, setError] = useState('');
  const load = useCallback(() => api<Data>('/api/connections').then(setData).catch((e) => setError(errorText(t, e))), [t]);
  useEffect(() => {
    void load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [load]);

  const send = async (path: string, body: unknown) => {
    try { await api(`/api/connections/${path}`, body); setError(''); setUrl(undefined); await load(); }
    catch (e) { setError((e as Error).message === 'invalid' ? t.badUrl : errorText(t, e as Error)); }
  };
  const save = (e: FormEvent) => { e.preventDefault(); void send('engine', { url: url ?? data!.engine.url }); };

  if (!data) return error ? <p role="alert" className="text-red-700">{error}</p> : null;
  const { engine, mcp } = data;

  return (
    <section className="space-y-4 rounded-xl border-2 border-teal-800 bg-white p-4">
      <h2 className="font-semibold">{t.nowTitle}</h2>

      <form onSubmit={save} className="space-y-2">
        <p className="text-sm font-medium">{t.engine}: VoiceStudio{' '}
          <span className={`ml-1 rounded-full px-2.5 py-0.5 text-xs ${engine.ok ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
            {engine.ok ? t.engineOk.replace('{n}', String(engine.voices)) : t.engineDown}
          </span>
        </p>
        <div className="flex flex-wrap gap-2">
          <input value={url ?? engine.url} onChange={(e) => setUrl(e.target.value)} aria-label={t.engine} className={`${input} min-w-56 flex-1`} />
          <button className={primary} disabled={url === undefined || url === engine.url}>{t.save}</button>
          {engine.url !== engine.fallback && <button type="button" className={button} onClick={() => send('engine', { url: engine.fallback })}>{t.useDefault}</button>}
        </div>
        <p className="text-xs text-slate-500">{t.engineHint}</p>
      </form>

      <div className="space-y-2 border-t border-slate-100 pt-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium">{t.aiUsing}</p>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={mcp.enabled} onChange={(e) => send('mcp', { enabled: e.target.checked })} /> {t.mcpOn}</label>
        </div>
        {!mcp.enabled && <p className="rounded-lg bg-amber-100 p-2 text-sm text-amber-900">{t.mcpOffNote}</p>}
        <ul className="flex flex-wrap gap-2">
          {KNOWN.map(([label]) => {
            const found = mcp.clients.filter((c) => known(c.name) === label);
            const allowed = mcp.enabled && !found.some((c) => c.blocked);
            const state = !allowed ? t.blockedNow : found.length ? t.seen : t.never;
            return (
              <li key={label} className={`rounded-full border px-3 py-1 text-xs ${!allowed ? 'border-amber-300 bg-amber-50' : found.length ? 'border-emerald-600 bg-emerald-50' : 'border-slate-200 text-slate-500'}`}>
                <strong>{label}</strong> · {state}
              </li>
            );
          })}
        </ul>
        {mcp.clients.length === 0 && <p className="text-sm text-slate-500">{t.noClients}</p>}
        <ul className="space-y-2">
          {mcp.clients.map((c) => (
            <li key={c.name} className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 p-2 text-sm">
              <span className="min-w-0 flex-1 break-words">
                <strong>{known(c.name) ?? c.name}</strong> {c.version}{known(c.name) && <span className="text-slate-400"> ({c.name})</span>}
                {c.blocked === 1 && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">{t.paused}</span>}
                <span className="block text-slate-500">
                  {t.lastSeen} {new Date(`${c.lastSeen.replace(' ', 'T')}Z`).toLocaleString()} · {t.calls.replace('{n}', String(c.calls))}{c.lastTool && ` · ${c.lastTool}`}
                </span>
              </span>
              <button type="button" className={button} onClick={() => send('clients', { name: c.name, blocked: c.blocked !== 1 })}>{c.blocked === 1 ? t.resume : t.pause}</button>
              {c.blocked !== 1 && <button type="button" className={button} onClick={() => send('clients', { name: c.name, remove: true })}>{t.removeItem}</button>}
            </li>
          ))}
        </ul>
        <p className="text-xs text-slate-500">{t.nameNote}</p>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </section>
  );
}

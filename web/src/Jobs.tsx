import { useEffect, useRef, useState } from 'react';
import { api } from './api.ts';
import type { Text } from './ui.ts';

type Job = { id: number; status: string; error: string | null; no: number; episode: number; episodeNo: number; voice: string };
const active = (j: Job) => j.status === 'queued' || j.status === 'running';

// แถบสถานะงานพากย์ เห็นได้ทุกหน้า และแจ้งเมื่อแต่ละงานจบ
export function Jobs({ t }: { t: Text }) {
  const [running, setRunning] = useState<Job[]>([]);
  const [finished, setFinished] = useState<Job[]>([]);
  const seen = useRef<Set<number>>(undefined);
  const text = useRef(t);
  text.current = t;

  useEffect(() => {
    let stopped = false;
    let timer: number;
    const label = (j: Job) => `${text.current.episode} ${j.episodeNo} ${text.current.segment} ${String(j.no).padStart(3, '0')} · ${j.voice}`;
    async function poll() {
      try {
        const jobs = await api<Job[]>('/api/jobs');
        if (stopped) return;
        setRunning(jobs.filter(active));
        const done = jobs.filter((j) => !active(j));
        // รอบแรกจำงานเก่าไว้เฉยๆ ไม่แจ้งย้อนหลัง
        const fresh = seen.current ? done.filter((j) => !seen.current!.has(j.id)) : [];
        seen.current = new Set([...(seen.current ?? []), ...done.map((j) => j.id)]);
        if (fresh.length) {
          setFinished((list) => [...list, ...fresh].slice(-4));
          if ('Notification' in window && Notification.permission === 'granted') {
            for (const j of fresh) new Notification(j.status === 'done' ? text.current.jobDone : text.current.jobFailed, { body: label(j) });
          }
        }
      } catch { /* เซิร์ฟเวอร์ยังไม่ตอบ ลองใหม่รอบหน้า */ }
      if (!stopped) timer = window.setTimeout(poll, 3000);
    }
    void poll();
    return () => { stopped = true; clearTimeout(timer); };
  }, []);

  const where = (j: Job) => `${t.episode} ${j.episodeNo} ${t.segment} ${String(j.no).padStart(3, '0')} · ${j.voice}`;
  const first = running.find((j) => j.status === 'running') ?? running[0];
  return (
    <div role="status" className="fixed top-3 right-3 z-10 flex w-72 max-w-[calc(100vw-1.5rem)] flex-col gap-2 text-sm">
      {first && (
        <div className="rounded-xl bg-teal-800 p-3 text-white shadow-lg">
          <p className="animate-pulse font-semibold">{t.jobRunning}…</p>
          <p>{where(first)}{running.length > 1 && ` (${t.left} ${running.length})`}</p>
        </div>
      )}
      {finished.map((j) => (
        <div key={j.id} className={`rounded-xl border bg-white p-3 shadow-lg ${j.status === 'done' ? 'border-emerald-600' : 'border-red-600'}`}>
          <p className="font-semibold">{j.status === 'done' ? `✓ ${t.jobDone}` : `✕ ${t.jobFailed}`}</p>
          <p>{where(j)}</p>
          {j.error && <p className="text-red-700">{j.error}</p>}
          <div className="mt-1 flex justify-between">
            <a href={`#/episodes/${j.episode}`} className="text-teal-800 underline">{t.open}</a>
            <button type="button" onClick={() => setFinished((l) => l.filter((x) => x.id !== j.id))} className="cursor-pointer text-slate-500">{t.close}</button>
          </div>
        </div>
      ))}
    </div>
  );
}

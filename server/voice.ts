import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { promisify } from 'node:util';

const run = promisify(execFile);
// แอปที่เปิดจาก Finder ไม่เห็น PATH ของ Homebrew จึงหาตำแหน่งเอง
export const tool = (name: string) => [`/opt/homebrew/bin/${name}`, `/usr/local/bin/${name}`].find((p) => existsSync(p)) ?? name;
const SEEDS = [42, 11, 23, 101, 202, 303, 404, 505];
const SUBS: [string, string][] = [['ตีห้า', 'ตีฮ่า'],
  ...'เล็ก จริง ช้า ดี สาย สาก เย็น แข็ง ดำ จาง เบา แกรก เด็ก ค่อย เฉย ข้าง เรียบ แน่ เงียบ หนุ่ม แก่ ใกล้ เก่า'.split(' ').map((w): [string, string] => [`${w}ๆ`, w + w])];

// สูตรจัดบทภาษาไทย: แก้คำที่อ่านเพี้ยน รวมวรรคสั้นเข้าด้วยกัน แล้วหยุดสั้นๆ ระหว่างวรรคยาว
export function toSpoken(text: string) {
  const words = SUBS.reduce((s, [a, b]) => s.replaceAll(a, b), text).split(/\s+/).filter(Boolean);
  const out: string[] = [];
  for (const w of words) {
    const last = out.at(-1);
    if (last !== undefined && ([...last].length < 9 || [...w].length < 9)) out[out.length - 1] = `${last} ${w}`;
    else out.push(w);
  }
  return out.join(' [pause 50ms] ');
}

export type Voice = { id: string; name: string; language: string; kind: string };

export function voiceStudio(base: () => string) {
  async function call(route: string, init?: RequestInit, timeout = 10_000) {
    const res = await fetch(base() + route, { ...init, signal: AbortSignal.timeout(timeout) }).catch(() => { throw new Error('offline'); });
    if (!res.ok) throw new Error(`VoiceStudio ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return res;
  }
  return {
    async voices(): Promise<Voice[]> {
      const body = await (await call('/profiles')).json();
      return (Array.isArray(body) ? body : body.profiles ?? []).map(({ id, name, language, kind }: Voice) => ({ id, name, language, kind }));
    },
    async sample(id: string) {
      const res = await call(`/profiles/${encodeURIComponent(id)}/audio`);
      return { type: res.headers.get('content-type') ?? 'audio/wav', data: Buffer.from(await res.arrayBuffer()) };
    },
    async speak(profileId: string, text: string, seed: number) {
      const form = new FormData();
      for (const [k, v] of Object.entries({ text, profile_id: profileId, language: 'Thai', speed: '0.9', effect_preset: 'warm', seed: String(seed) })) form.set(k, v);
      const wav = Buffer.from(await (await call('/generate', { method: 'POST', body: form }, 15 * 60_000)).arrayBuffer());
      if (wav.subarray(0, 4).toString() !== 'RIFF') throw new Error('VoiceStudio ไม่ได้ส่งไฟล์ WAV');
      return wav;
    },
    async listen(wav: Buffer) {
      const form = new FormData();
      form.set('audio', new Blob([new Uint8Array(wav)], { type: 'audio/wav' }), 'take.wav');
      form.set('language', 'th');
      form.set('mode', 'accurate');
      return String((await (await call('/transcribe', { method: 'POST', body: form }, 5 * 60_000)).json()).text ?? '').trim();
    },
  };
}
export type Studio = ReturnType<typeof voiceStudio>;

// ตัดความเงียบหัวท้ายเหลือ 0.08 วินาที และปรับความดังไป -18 LUFS
async function polish(input: string, output: string) {
  const trim = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.08';
  const both = `${trim},areverse,${trim},areverse`;
  const ffmpeg = async (args: string[]) => (await run(tool('ffmpeg'), ['-hide_banner', '-nostdin', '-y', ...args], { maxBuffer: 32e6 })).stderr;
  const log = await ffmpeg(['-i', input, '-af', `${both},ebur128`, '-f', 'null', '-']);
  const loud = Number(/I:\s+(-?[\d.]+) LUFS/.exec(log.slice(log.lastIndexOf('Summary:')))?.[1]);
  const gain = Number.isFinite(loud) && loud > -60 ? -18 - loud : 0;
  await ffmpeg(['-i', input, '-af', `${both},volume=${gain.toFixed(2)}dB,alimiter=limit=0.84:level=false`, '-ar', '24000', '-ac', '1', '-c:a', 'pcm_s16le', output]);
  const { stdout } = await run(tool('ffprobe'), ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', output]);
  return Math.round(Number(stdout) * 100) / 100;
}

type Row = Record<string, string | number | null>;

export function ensureVoice(db: DatabaseSync, project: number, v: Voice) {
  const found = db.prepare('SELECT id FROM voice WHERE project_id = ? AND profile_id = ?').get(project, v.id) as { id: number } | undefined;
  if (found) return found.id;
  const provider = (db.prepare("SELECT id FROM provider WHERE name = 'voicestudio'").get()
    ?? { id: db.prepare("INSERT INTO provider(name, kind, mode) VALUES ('voicestudio', 'tts', 'api')").run().lastInsertRowid }) as { id: number };
  const taken = db.prepare('SELECT 1 FROM voice WHERE project_id = ? AND name = ?').get(project, v.name);
  return Number(db.prepare('INSERT INTO voice(project_id, provider_id, name, profile_id) VALUES (?, ?, ?, ?)')
    .run(project, provider.id, taken ? `${v.name} (${v.id})` : v.name, v.id).lastInsertRowid);
}

export function segmentContext(db: DatabaseSync, segment: number) {
  return db.prepare(`SELECT s.project_id AS project, p.slug, s.source_lang AS lang, g.text FROM segment sg
    JOIN episode e ON e.id = sg.episode_id JOIN story s ON s.id = e.story_id JOIN project p ON p.id = s.project_id
    JOIN segment_lang g ON g.segment_id = sg.id AND g.lang = s.source_lang WHERE sg.id = ?`).get(segment) as
    { project: number; slug: string; lang: string; text: string } | undefined;
}

export function nextSeed(db: DatabaseSync, segment: number, voice: number) {
  const used = new Set((db.prepare(`SELECT seed FROM take WHERE segment_id = ? AND voice_id = ?
    UNION SELECT json_extract(input, '$.seed') FROM task WHERE service = 'tts' AND status IN ('queued', 'running')
    AND json_extract(input, '$.segment') = ? AND json_extract(input, '$.voice') = ?`).all(segment, voice, segment, voice) as Row[]).map((r) => r.seed));
  return SEEDS.find((s) => !used.has(s)) ?? 1000 + Math.floor(Math.random() * 1e6);
}

// ทำทีละงาน ไม่ส่งซ้อนเข้า VoiceStudio
export function createWorker(db: DatabaseSync, dataDir: string, studio: Studio) {
  let busy = false;
  let stopping = false;
  db.prepare("UPDATE task SET status = 'queued' WHERE service = 'tts' AND status = 'running'").run();

  function isCancelled(taskId: number) {
    return (db.prepare('SELECT status FROM task WHERE id = ?').get(taskId) as { status: string } | undefined)?.status === 'cancelled';
  }

  async function one(task: { id: number; input: string }) {
    const { segment, voice, seed } = JSON.parse(task.input) as { segment: number; voice: number; seed: number };
    if (isCancelled(task.id)) return;
    const ctx = segmentContext(db, segment)!;
    const { profile } = db.prepare('SELECT profile_id AS profile FROM voice WHERE id = ?').get(voice) as { profile: string };
    const say = toSpoken(ctx.text);
    const relative = path.join('files', ctx.slug, 'takes', `${segment}-${task.id}.wav`);
    const target = path.join(dataDir, relative);
    mkdirSync(path.dirname(target), { recursive: true });
    const raw = `${target}.raw.wav`;
    writeFileSync(raw, await studio.speak(profile, say, seed));
    if (isCancelled(task.id)) {
      rmSync(raw, { force: true });
      db.prepare("UPDATE task SET status = 'cancelled', finished_at = datetime('now') WHERE id = ?").run(task.id);
      return;
    }
    let seconds: number;
    try { seconds = await polish(raw, target); } finally { rmSync(raw, { force: true }); }
    if (isCancelled(task.id)) {
      db.prepare("UPDATE task SET status = 'cancelled', finished_at = datetime('now') WHERE id = ?").run(task.id);
      return;
    }
    const heard = await studio.listen(await import('node:fs/promises').then((f) => f.readFile(target))).catch(() => null);
    if (isCancelled(task.id)) {
      db.prepare("UPDATE task SET status = 'cancelled', finished_at = datetime('now') WHERE id = ?").run(task.id);
      return;
    }
    const asset = db.prepare("INSERT INTO asset(project_id, kind, file, seconds, origin) VALUES (?, 'voice', ?, ?, 'voicestudio')").run(ctx.project, relative, seconds).lastInsertRowid;
    db.prepare('INSERT INTO take(segment_id, lang, asset_id, task_id, voice_id, say, seed, heard) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(segment, ctx.lang, asset, task.id, voice, say, seed, heard);
    db.prepare(`UPDATE segment_lang SET say = ?, current_take_id = (SELECT max(id) FROM take WHERE segment_id = ? AND lang = ?)
      WHERE segment_id = ? AND lang = ? AND current_take_id IS NULL`).run(say, segment, ctx.lang, segment, ctx.lang);
    db.prepare("UPDATE task SET status = 'done', asset_id = ?, finished_at = datetime('now') WHERE id = ?").run(asset, task.id);
  }

  return {
    kick: async function() {
      if (busy || stopping) return;
      busy = true;
      for (;;) {
        if (stopping) break;
        const task = db.prepare("SELECT id, input FROM task WHERE service = 'tts' AND status = 'queued' ORDER BY id LIMIT 1").get() as { id: number; input: string } | undefined;
        if (!task) break;
        db.prepare("UPDATE task SET status = 'running' WHERE id = ?").run(task.id);
        try { await one(task); } catch (e) {
          console.error(e);
          db.prepare("UPDATE task SET status = 'failed', error = ?, finished_at = datetime('now') WHERE id = ?").run((e as Error).message, task.id);
        }
      }
      busy = false;
      stopping = false;
    },
    stop: function() {
      stopping = true;
      db.prepare("UPDATE task SET status = 'cancelled' WHERE service = 'tts' AND status IN ('queued', 'running')").run();
    }
  };
}

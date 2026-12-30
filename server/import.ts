import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';

export type ImportOptions = { project: string; story: string; title: string; no: number; folder: string; voice?: { name: string; profile: string } };

const rows = (file: string) => readFileSync(file, 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim()).map((l) => l.split('\t'));

// นำเข้าโฟลเดอร์พากย์ (script.tsv, timing.tsv, segments/NNN.wav) โดยคัดลอกไฟล์ ต้นฉบับไม่ถูกแก้
export function importEpisode(db: DatabaseSync, dataDir: string, o: ImportOptions) {
  const id = (sql: string, ...args: (string | number | null)[]) => (db.prepare(sql).get(...args) as { id: number } | undefined)?.id;
  const add = (sql: string, ...args: (string | number | null)[]) => Number(db.prepare(sql).run(...args).lastInsertRowid);

  const project = id('SELECT id FROM project WHERE slug = ?', o.project);
  if (!project) throw new Error(`ไม่พบโครงการ ${o.project}`);

  const script = rows(path.join(o.folder, 'script.tsv'));
  const times = new Map(rows(path.join(o.folder, 'timing.tsv')).slice(1).map((r) => [Number(r[0]), { start: Number(r[1]), end: Number(r[2]) }]));
  const notes = path.join(o.folder, 'settings.md');
  const scenes = existsSync(notes) ? [...readFileSync(notes, 'utf8').matchAll(/\|\s*scene(\d+)\.\w+\s*\|\s*(\d+)-(\d+)\s*\|/g)].map((m) => m.slice(1).map(Number)) : [];

  db.exec('BEGIN');
  try {
    const provider = id("SELECT id FROM provider WHERE name = 'voicestudio'")
      ?? add("INSERT INTO provider(name, kind, mode) VALUES ('voicestudio', 'tts', 'api')");
    const narrator = o.voice ?? { name: 'imported', profile: '' };
    const voice = id('SELECT id FROM voice WHERE project_id = ? AND name = ?', project, narrator.name)
      ?? add('INSERT INTO voice(project_id, provider_id, name, profile_id, options) VALUES (?, ?, ?, ?, ?)',
        project, provider, narrator.name, narrator.profile, JSON.stringify({ speed: 0.9, effect: 'warm', lufs: -18 }));
    const story = id('SELECT id FROM story WHERE project_id = ? AND code = ?', project, o.story)
      ?? add('INSERT INTO story(project_id, code) VALUES (?, ?)', project, o.story);
    db.prepare("INSERT OR IGNORE INTO story_lang(story_id, lang, title, narrator_voice_id) VALUES (?, 'th', ?, ?)").run(story, o.title, voice);
    if (id('SELECT id FROM episode WHERE story_id = ? AND no = ?', story, o.no)) throw new Error(`มีตอน ${o.no} อยู่แล้ว`);
    const episode = add('INSERT INTO episode(story_id, no) VALUES (?, ?)', story, o.no);
    const sceneIds = scenes.map(([no, from, to]) => ({ from, to, id: add('INSERT INTO scene(episode_id, no) VALUES (?, ?)', episode, no!) }));

    const relative = path.join('files', o.project, `${o.story}-EP${o.no}`);
    mkdirSync(path.join(dataDir, relative), { recursive: true });
    for (const [code, text] of script) {
      const no = Number(code);
      const scene = sceneIds.find((s) => no >= s.from! && no <= s.to!)?.id ?? null;
      const segment = add('INSERT INTO segment(episode_id, scene_id, no) VALUES (?, ?, ?)', episode, scene, no);
      const time = times.get(no);
      const next = times.get(no + 1);
      const pause = time && next ? Math.max(0, Math.round((next.start - time.end) * 1000)) : 440;
      db.prepare("INSERT INTO segment_lang(segment_id, lang, text, say, pause_ms) VALUES (?, 'th', ?, ?, ?)").run(segment, text!, text!, pause);

      const source = path.join(o.folder, 'segments', `${code}.wav`);
      if (!existsSync(source)) continue;
      const file = path.join(relative, `${code}.wav`);
      copyFileSync(source, path.join(dataDir, file));
      const asset = add("INSERT INTO asset(project_id, kind, file, seconds, origin) VALUES (?, 'voice', ?, ?, ?)",
        project, file, time ? Math.round((time.end - time.start) * 100) / 100 : null, `import:${path.basename(o.folder)}`);
      const take = add("INSERT INTO take(segment_id, lang, asset_id, voice_id, say) VALUES (?, 'th', ?, ?, ?)", segment, asset, voice, text!);
      db.prepare("UPDATE segment_lang SET current_take_id = ? WHERE segment_id = ? AND lang = 'th'").run(take, segment);
    }
    db.exec('COMMIT');
    return { episode, segments: script.length };
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

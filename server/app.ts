import express, { type ErrorRequestHandler } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { voiceStudio } from './voice.ts';
import { voiceRoutes } from './voice-routes.ts';
import { checkSystem } from './system.ts';
import { mcpRoutes } from './mcp.ts';
import { coverRoutes } from './cover.ts';
import { connectionRoutes, getSetting } from './connections.ts';

const lang = z.enum(['th', 'en']).default('th');
const newProject = z.object({
  slug: z.string().regex(/^[a-z0-9][a-z0-9-]{0,39}$/),
  name: z.string().trim().min(1).max(120),
});

export function createApp(db: DatabaseSync, webDir?: string, dataDir?: string, voiceUrl = process.env.VOICESTUDIO_URL ?? 'http://127.0.0.1:3900') {
  const app = express();
  // กันเว็บอื่นในเบราว์เซอร์แอบเรียก API ในเครื่อง
  app.use((req, res, next) => {
    if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host ?? '')) return void res.status(403).json({ error: 'host' });
    if (req.method !== 'GET' && req.method !== 'HEAD' && !req.is('application/json')) return void res.status(415).json({ error: 'json' });
    next();
  });
  app.use(express.json({ limit: '1mb' }));

  mcpRoutes(app, db);

  app.get('/api/health', (_req, res) => void res.json({ app: 'll-platform', ok: true }));

  app.get('/api/master', (req, res) => {
    const q = z.object({ scheme: z.enum(['topic', 'format', 'service', 'platform', 'ratio']), parent: z.string().optional(), lang }).parse(req.query);
    // ไม่มีคำแปลในภาษาที่ขอ ใช้ภาษาอังกฤษแทน
    res.json(db.prepare(`
      SELECT m.code, coalesce(l.name, en.name) AS name,
        (SELECT count(*) FROM master c WHERE c.scheme = m.scheme AND c.parent_code = m.code) AS children
      FROM master m
      JOIN master_label en ON en.scheme = m.scheme AND en.code = m.code AND en.lang = 'en'
      LEFT JOIN master_label l ON l.scheme = m.scheme AND l.code = m.code AND l.lang = ?
      WHERE m.scheme = ? AND m.parent_code IS ? AND m.active = 1
      ORDER BY m.rowid`).all(q.lang, q.scheme, q.parent ?? null));
  });

  app.get('/api/projects', (_req, res) => void res.json(db.prepare("SELECT id, slug, name, plan, (SELECT substr(c.file, length('files/covers/') + 1) FROM project_cover c WHERE c.project_id = project.id) AS cover FROM project ORDER BY id").all()));
  app.post('/api/projects', (req, res) => {
    const p = newProject.parse(req.body);
    if (db.prepare('SELECT 1 FROM project WHERE slug = ?').get(p.slug)) return void res.status(409).json({ error: 'duplicate' });
    const { lastInsertRowid } = db.prepare('INSERT INTO project(slug, name) VALUES (?, ?)').run(p.slug, p.name);
    res.status(201).json({ id: Number(lastInsertRowid), ...p, plan: 'free' });
  });

  app.get('/api/projects/:slug', (req, res) => {
    const project = db.prepare("SELECT id, slug, name, (SELECT substr(c.file, length('files/covers/') + 1) FROM project_cover c WHERE c.project_id = project.id) AS cover FROM project WHERE slug = ?").get(req.params.slug);
    if (!project) return void res.status(404).json({ error: 'notFound' });
    const episodes = db.prepare(`
      SELECT e.id, e.no, s.code AS story, sl.title AS storyTitle,
        count(g.segment_id) AS total, count(g.current_take_id) AS voiced,
        coalesce(sum(g.status = 'approved'), 0) AS approved
      FROM story s
      JOIN story_lang sl ON sl.story_id = s.id AND sl.lang = s.source_lang
      JOIN episode e ON e.story_id = s.id
      LEFT JOIN segment sg ON sg.episode_id = e.id
      LEFT JOIN segment_lang g ON g.segment_id = sg.id AND g.lang = s.source_lang
      WHERE s.project_id = ?
      GROUP BY e.id ORDER BY s.code, e.no`).all((project as { id: number }).id);
    const stories = db.prepare(`SELECT s.id, s.code, sl.title, sl.synopsis FROM story s
      JOIN story_lang sl ON sl.story_id = s.id AND sl.lang = s.source_lang WHERE s.project_id = ? ORDER BY s.code`).all((project as { id: number }).id);
    const picked = db.prepare(`
      SELECT p.scheme, p.code, coalesce(l.name, en.name) AS name FROM project_master p
      JOIN master_label en ON en.scheme = p.scheme AND en.code = p.code AND en.lang = 'en'
      LEFT JOIN master_label l ON l.scheme = p.scheme AND l.code = p.code AND l.lang = ?
      WHERE p.project_id = ? ORDER BY p.scheme, p.code`).all(lang.parse(req.query.lang), (project as { id: number }).id);
    res.json({ ...project, stories, episodes, master: picked });
  });

  app.post('/api/projects/:slug', (req, res) => {
    const change = newProject.extend({
      stories: z.array(z.object({ id: z.number().int(), title: z.string().trim().min(1).max(200), synopsis: z.string().max(5000) })).default([]),
      // ไม่ส่งมา = ไม่แก้ ส่งรายการว่าง = ล้างทั้งหมด
      master: z.array(z.object({ scheme: z.enum(['topic', 'format', 'service', 'platform', 'ratio']), code: z.string().max(60) })).max(200).optional(),
    }).parse(req.body);
    const project = db.prepare('SELECT id FROM project WHERE slug = ?').get(req.params.slug) as { id: number } | undefined;
    if (!project) return void res.status(404).json({ error: 'notFound' });
    if (db.prepare('SELECT 1 FROM project WHERE slug = ? AND id <> ?').get(change.slug, project.id)) return void res.status(409).json({ error: 'duplicate' });
    const known = db.prepare('SELECT 1 FROM master WHERE scheme = ? AND code = ?');
    if (change.master?.some((m) => !known.get(m.scheme, m.code))) return void res.status(400).json({ error: 'invalid' });
    db.exec('BEGIN');
    try {
      if (change.master) {
        db.prepare('DELETE FROM project_master WHERE project_id = ?').run(project.id);
        const add = db.prepare('INSERT OR IGNORE INTO project_master(project_id, scheme, code) VALUES (?, ?, ?)');
        for (const m of change.master) add.run(project.id, m.scheme, m.code);
      }
      db.prepare('UPDATE project SET name = ?, slug = ? WHERE id = ?').run(change.name, change.slug, project.id);
      // แก้ได้เฉพาะเรื่องของโครงการนี้
      const story = db.prepare(`UPDATE story_lang SET title = ?, synopsis = ?
        WHERE story_id = (SELECT id FROM story WHERE id = ? AND project_id = ?)
        AND lang = (SELECT source_lang FROM story WHERE id = story_lang.story_id)`);
      for (const s of change.stories) story.run(s.title, s.synopsis, s.id, project.id);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    res.json({ slug: change.slug });
  });

  // เพิ่มตอนจากบทที่วาง: หนึ่งบรรทัด = หนึ่งท่อน บรรทัดว่าง = ขึ้นฉากใหม่
  app.post('/api/projects/:slug/episodes', (req, res) => {
    const e = z.object({
      story: z.number().int().nullable(),
      title: z.string().trim().max(200).default(''),
      no: z.number().int().min(1).max(9999),
      script: z.string().max(200_000),
    }).parse(req.body);
    const scenes = e.script.split(/\r?\n\s*\r?\n/).map((s) => s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)).filter((s) => s.length);
    const project = db.prepare('SELECT id FROM project WHERE slug = ?').get(req.params.slug) as { id: number } | undefined;
    if (!project) return void res.status(404).json({ error: 'notFound' });
    const found = e.story === null ? undefined : db.prepare('SELECT id, source_lang AS lang FROM story WHERE id = ? AND project_id = ?')
      .get(e.story, project.id) as { id: number; lang: string } | undefined;
    if (!scenes.length || (e.story === null ? !e.title : !found)) return void res.status(400).json({ error: 'invalid' });
    if (found && db.prepare('SELECT 1 FROM episode WHERE story_id = ? AND no = ?').get(found.id, e.no)) return void res.status(409).json({ error: 'duplicate' });

    const add = (sql: string, ...args: (string | number | null)[]) => Number(db.prepare(sql).run(...args).lastInsertRowid);
    db.exec('BEGIN');
    try {
      let story = found?.id;
      if (story === undefined) {
        const used = db.prepare('SELECT 1 FROM story WHERE project_id = ? AND code = ?');
        let n = 1;
        while (used.get(project.id, `S${String(n).padStart(3, '0')}`)) n++;
        story = add('INSERT INTO story(project_id, code) VALUES (?, ?)', project.id, `S${String(n).padStart(3, '0')}`);
        add("INSERT INTO story_lang(story_id, lang, title) VALUES (?, 'th', ?)", story, e.title);
      }
      const lang = found?.lang ?? 'th';
      const episode = add('INSERT INTO episode(story_id, no) VALUES (?, ?)', story, e.no);
      let no = 0;
      scenes.forEach((lines, i) => {
        const scene = add('INSERT INTO scene(episode_id, no) VALUES (?, ?)', episode, i + 1);
        for (const text of lines) {
          const segment = add('INSERT INTO segment(episode_id, scene_id, no) VALUES (?, ?, ?)', episode, scene, ++no);
          add('INSERT INTO segment_lang(segment_id, lang, text, say, pause_ms) VALUES (?, ?, ?, ?, 440)', segment, lang, text, text);
        }
      });
      db.exec('COMMIT');
      res.status(201).json({ episode, segments: no });
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  });

  app.get('/api/episodes/:id', (req, res) => {
    const episode = db.prepare(`
      SELECT e.id, e.no, p.slug AS project, sl.title AS storyTitle, v.profile_id AS narrator FROM episode e
      JOIN story s ON s.id = e.story_id JOIN project p ON p.id = s.project_id
      JOIN story_lang sl ON sl.story_id = s.id AND sl.lang = s.source_lang
      LEFT JOIN voice v ON v.id = sl.narrator_voice_id
      WHERE e.id = ?`).get(Number(req.params.id));
    if (!episode) return void res.status(404).json({ error: 'notFound' });
    const segments = db.prepare(`
      SELECT sg.id, sg.no, sc.no AS scene, g.text, g.status, g.note, g.pause_ms AS pauseMs, a.id AS assetId, a.seconds
      FROM segment sg
      JOIN episode e ON e.id = sg.episode_id JOIN story s ON s.id = e.story_id
      JOIN segment_lang g ON g.segment_id = sg.id AND g.lang = s.source_lang
      LEFT JOIN scene sc ON sc.id = sg.scene_id
      LEFT JOIN take t ON t.id = g.current_take_id
      LEFT JOIN asset a ON a.id = t.asset_id
      WHERE sg.episode_id = ? ORDER BY sg.no`).all(Number(req.params.id));
    res.json({ ...episode, segments });
  });

  app.post('/api/segments/:id', (req, res) => {
    const change = z.object({ status: z.enum(['waiting', 'approved', 'fix']).optional(), note: z.string().max(2000).optional() }).parse(req.body);
    const where = `segment_id = ? AND lang = (SELECT s.source_lang FROM segment sg JOIN episode e ON e.id = sg.episode_id
      JOIN story s ON s.id = e.story_id WHERE sg.id = segment_lang.segment_id)`;
    const id = Number(req.params.id);
    const current = db.prepare(`SELECT status, note, current_take_id AS take FROM segment_lang WHERE ${where}`).get(id) as
      { status: string; note: string; take: number | null } | undefined;
    if (!current) return void res.status(404).json({ error: 'notFound' });
    if (change.status === 'approved' && !current.take) return void res.status(422).json({ error: 'noAudio' });
    const status = change.status ?? current.status;
    db.prepare(`UPDATE segment_lang SET status = ?, note = ?,
      approved_at = CASE WHEN ? = 'approved' THEN datetime('now') END WHERE ${where}`)
      .run(status, change.note ?? current.note, status, id);
    res.json({ status, note: change.note ?? current.note });
  });

  // อนุมัติเฉพาะท่อนที่รอฟังและมีเสียงแล้ว ท่อนที่ให้แก้ไม่ถูกแตะ
  app.post('/api/episodes/:id/approve', (req, res) => {
    const { changes } = db.prepare(`UPDATE segment_lang SET status = 'approved', approved_at = datetime('now')
      WHERE status = 'waiting' AND current_take_id IS NOT NULL
      AND lang = (SELECT s.source_lang FROM episode e JOIN story s ON s.id = e.story_id WHERE e.id = ?)
      AND segment_id IN (SELECT id FROM segment WHERE episode_id = ?)`).run(Number(req.params.id), Number(req.params.id));
    res.json({ approved: Number(changes) });
  });

  app.get('/api/assets/:id', (req, res) => {
    const asset = db.prepare('SELECT file FROM asset WHERE id = ?').get(Number(req.params.id)) as { file: string } | undefined;
    if (!asset || !dataDir) return void res.status(404).json({ error: 'notFound' });
    res.sendFile(asset.file, { root: dataDir });
  });

  if (dataDir) {
    const engineUrl = () => getSetting(db, 'voicestudio') ?? voiceUrl;
    const studio = voiceStudio(engineUrl);
    connectionRoutes(app, db, studio, engineUrl, voiceUrl);
    voiceRoutes(app, db, dataDir, studio);
    coverRoutes(app, db, dataDir);
    app.get('/api/system', async (_req, res) => void res.json(await checkSystem(dataDir, studio)));
  }

  if (webDir) app.use(express.static(webDir));

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof z.ZodError) return void res.status(400).json({ error: 'invalid' });
    console.error(err);
    res.status(err.status ?? 500).json({ error: 'server' });
  };
  app.use(onError);
  return app;
}

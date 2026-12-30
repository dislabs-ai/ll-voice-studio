import type { Express } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { createWorker, ensureVoice, nextSeed, segmentContext, type Studio } from './voice.ts';

const pick = z.object({ profile: z.string().min(1).max(100) });

export function voiceRoutes(app: Express, db: DatabaseSync, dataDir: string, studio: Studio) {
  const { kick, stop } = createWorker(db, dataDir, studio);
  void kick();
  const profile = async (id: string) => (await studio.voices()).find((v) => v.id === id);

  app.get('/api/voices', async (_req, res) => {
    try { res.json(await studio.voices()); } catch { res.status(502).json({ error: 'offline' }); }
  });
  app.get('/api/voices/:id/sample', async (req, res) => {
    try {
      const s = await studio.sample(req.params.id);
      res.type(s.type).send(s.data);
    } catch { res.status(404).json({ error: 'noSample' }); }
  });

  // เสียงคนเล่าของเรื่อง ใช้เป็นค่าเริ่มต้นตอนพากย์ใหม่ ไม่เปลี่ยนเสียงที่มีอยู่
  app.post('/api/episodes/:id/voice', async (req, res) => {
    const story = db.prepare('SELECT s.id, s.project_id AS project, s.source_lang AS lang FROM episode e JOIN story s ON s.id = e.story_id WHERE e.id = ?')
      .get(Number(req.params.id)) as { id: number; project: number; lang: string } | undefined;
    const voice = await profile(pick.parse(req.body).profile).catch(() => undefined);
    if (!story || !voice) return void res.status(404).json({ error: 'notFound' });
    db.prepare('UPDATE story_lang SET narrator_voice_id = ? WHERE story_id = ? AND lang = ?').run(ensureVoice(db, story.project, voice), story.id, story.lang);
    res.json({ profile: voice.id });
  });

  app.post('/api/segments/:id/voice', async (req, res) => {
    const segment = Number(req.params.id);
    const ctx = segmentContext(db, segment);
    let voice;
    try { voice = await profile(pick.parse(req.body).profile); } catch (e) {
      if (e instanceof z.ZodError) throw e;
      return void res.status(502).json({ error: 'offline' });
    }
    if (!ctx || !voice) return void res.status(404).json({ error: 'notFound' });
    const id = ensureVoice(db, ctx.project, voice);
    db.prepare("INSERT INTO task(project_id, service, input) VALUES (?, 'tts', ?)").run(ctx.project, JSON.stringify({ segment, voice: id, seed: nextSeed(db, segment, id) }));
    void kick();
    res.status(202).json({ queued: true });
  });

  // พากย์ทุกท่อนที่รออยู่ในตอนนี้ทีเดียว
  app.post('/api/episodes/:id/voice-all', async (req, res) => {
    const story = db.prepare('SELECT s.id, s.project_id AS project FROM episode e JOIN story s ON s.id = e.story_id WHERE e.id = ?')
      .get(Number(req.params.id)) as { id: number; project: number } | undefined;
    const { profile: profileId } = z.object({ profile: z.string().min(1).max(100) }).parse(req.body);
    const voice = await profile(profileId).catch(() => undefined);
    if (!story || !voice) return void res.status(404).json({ error: 'notFound' });
    const voiceId = ensureVoice(db, story.project, voice);
    const segments = db.prepare(`SELECT sg.id FROM segment sg
      JOIN segment_lang g ON g.segment_id = sg.id AND g.lang = (SELECT s.source_lang FROM episode e JOIN story s ON s.id = e.story_id WHERE e.id = ?)
      WHERE sg.episode_id = ?
      ORDER BY sg.no`).all(Number(req.params.id), Number(req.params.id)) as { id: number }[];
    let queued = 0;
    for (const seg of segments) {
      db.prepare("INSERT INTO task(project_id, service, input) VALUES (?, 'tts', ?)").run(story.project, JSON.stringify({ segment: seg.id, voice: voiceId, seed: nextSeed(db, seg.id, voiceId) }));
      queued++;
    }
    void kick();
    res.status(202).json({ queued });
  });

  // หยุดพากย์ทุกงานที่รออยู่และงานที่กำลังทำ
  app.post('/api/jobs/stop', (_req, res) => {
    stop();
    res.json({ stopped: true });
  });

  // งานพากย์ล่าสุด ใช้แสดงสถานะและแจ้งเตือนได้จากทุกหน้า
  app.get('/api/jobs', (_req, res) => void res.json(db.prepare(`
    SELECT k.id, k.status, k.error, sg.no, sg.episode_id AS episode, e.no AS episodeNo, v.name AS voice
    FROM task k
    JOIN segment sg ON sg.id = json_extract(k.input, '$.segment')
    JOIN episode e ON e.id = sg.episode_id
    JOIN voice v ON v.id = json_extract(k.input, '$.voice')
    WHERE k.service = 'tts' AND (k.status IN ('queued', 'running') OR k.id > (SELECT coalesce(max(id), 0) - 50 FROM task))
    ORDER BY k.id`).all()));

  app.get('/api/segments/:id/takes', (req, res) => {
    const segment = Number(req.params.id);
    const takes = db.prepare(`SELECT t.id, v.name AS voice, t.asset_id AS assetId, a.seconds, t.heard, coalesce(g.current_take_id = t.id, 0) AS current
      FROM take t JOIN voice v ON v.id = t.voice_id JOIN asset a ON a.id = t.asset_id
      JOIN segment_lang g ON g.segment_id = t.segment_id AND g.lang = t.lang WHERE t.segment_id = ? ORDER BY t.id`).all(segment);
    const tasks = db.prepare("SELECT id, status, error FROM task WHERE service = 'tts' AND json_extract(input, '$.segment') = ? ORDER BY id").all(segment) as { status: string; error: string | null }[];
    const last = tasks.at(-1);
    res.json({ takes, pending: tasks.filter((t) => t.status === 'queued' || t.status === 'running').length, error: last?.status === 'failed' ? last.error : null });
  });

  app.post('/api/segments/:id/take', (req, res) => {
    const segment = Number(req.params.id);
    const { take } = z.object({ take: z.number().int() }).parse(req.body);
    const row = db.prepare('SELECT t.lang, t.say, t.asset_id AS assetId, a.seconds FROM take t JOIN asset a ON a.id = t.asset_id WHERE t.id = ? AND t.segment_id = ?')
      .get(take, segment) as { lang: string; say: string; assetId: number; seconds: number } | undefined;
    if (!row) return void res.status(404).json({ error: 'notFound' });
    // เปลี่ยนเสียงแล้ว คำอนุมัติหรือคำสั่งแก้เดิมใช้ไม่ได้ ต้องฟังใหม่
    db.prepare("UPDATE segment_lang SET current_take_id = ?, say = ?, status = 'waiting', approved_at = NULL WHERE segment_id = ? AND lang = ?")
      .run(take, row.say, segment, row.lang);
    res.json({ status: 'waiting', assetId: row.assetId, seconds: row.seconds });
  });
}

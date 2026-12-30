import type { Express } from 'express';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';

const JPEG = 'data:image/jpeg;base64,';

// ปกโครงการ หน้าเว็บย่อรูปเป็น JPEG ก่อนส่ง เซิร์ฟเวอร์รับเฉพาะ JPEG
export function coverRoutes(app: Express, db: DatabaseSync, dataDir: string) {
  const find = (slug: string) => db.prepare(`SELECT p.id, c.file FROM project p LEFT JOIN project_cover c ON c.project_id = p.id WHERE p.slug = ?`)
    .get(slug) as { id: number; file: string | null } | undefined;

  app.get('/api/projects/:slug/cover', (req, res) => {
    const file = find(req.params.slug)?.file;
    if (!file) return void res.status(404).json({ error: 'notFound' });
    res.sendFile(file, { root: dataDir });
  });

  app.post('/api/projects/:slug/cover', (req, res) => {
    const { image } = z.object({ image: z.string().startsWith(JPEG).max(900_000).nullable() }).parse(req.body);
    const project = find(String(req.params.slug));
    if (!project) return void res.status(404).json({ error: 'notFound' });
    let file: string | null = null;
    if (image) {
      const data = Buffer.from(image.slice(JPEG.length), 'base64');
      if (data[0] !== 0xff || data[1] !== 0xd8) return void res.status(400).json({ error: 'invalid' });
      file = path.join('files', 'covers', `${project.id}-${Date.now()}.jpg`);
      mkdirSync(path.join(dataDir, 'files', 'covers'), { recursive: true });
      writeFileSync(path.join(dataDir, file), data);
      db.prepare('INSERT INTO project_cover(project_id, file) VALUES (?, ?) ON CONFLICT(project_id) DO UPDATE SET file = excluded.file').run(project.id, file);
    } else db.prepare('DELETE FROM project_cover WHERE project_id = ?').run(project.id);
    if (project.file) rmSync(path.join(dataDir, project.file), { force: true });
    res.json({ cover: file && path.basename(file) });
  });
}

import type { Express, Request } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import type { Studio } from './voice.ts';

export const getSetting = (db: DatabaseSync, key: string) => (db.prepare('SELECT value FROM setting WHERE key = ?').get(key) as { value: string } | undefined)?.value;
const setSetting = (db: DatabaseSync, key: string, value: string) =>
  db.prepare('INSERT INTO setting(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);

// MCP ไม่มีการเชื่อมค้าง จึงจดว่าโปรแกรมไหนเรียกเข้ามาล่าสุดเมื่อไร
// ชื่อโปรแกรมเป็นสิ่งที่โปรแกรมบอกเอง ใช้ดูและพักการใช้งานได้ แต่ไม่ใช่การยืนยันตัวตน
export function mcpCaller(db: DatabaseSync, req: Request) {
  const body = (req.body ?? {}) as { method?: string; params?: { name?: unknown; clientInfo?: { name?: unknown; version?: unknown } } };
  const init = body.method === 'initialize';
  let name = init ? String(body.params?.clientInfo?.name ?? '') : String(req.headers['mcp-session-id'] ?? '');
  if (!init) try { name = decodeURIComponent(name); } catch { /* ใช้ค่าดิบ */ }
  name = (name || req.headers['user-agent'] || 'unknown').slice(0, 80);
  const tool = body.method === 'tools/call' ? String(body.params?.name ?? '').slice(0, 80) : null;
  const version = init ? String(body.params?.clientInfo?.version ?? '').slice(0, 40) : null;
  db.prepare(`INSERT INTO mcp_client(name, version, calls, last_tool) VALUES (?, coalesce(?, ''), ?, ?)
    ON CONFLICT(name) DO UPDATE SET version = coalesce(?, version), calls = calls + ?, last_tool = coalesce(?, last_tool), last_seen = datetime('now')`)
    .run(name, version, tool ? 1 : 0, tool, version, tool ? 1 : 0, tool);
  const off = getSetting(db, 'mcp') === 'off';
  const blocked = (db.prepare('SELECT blocked FROM mcp_client WHERE name = ?').get(name) as { blocked: number }).blocked === 1;
  return { name, init, allowed: !off && !blocked };
}

const localUrl = z.string().trim().max(200).regex(/^http:\/\/(127\.0\.0\.1|localhost)(:\d{1,5})?\/?$/);

export function connectionRoutes(app: Express, db: DatabaseSync, studio: Studio, engineUrl: () => string, fallback: string) {
  app.get('/api/connections', async (_req, res) => {
    const voices = await studio.voices().catch(() => null);
    res.json({
      engine: { url: engineUrl(), fallback, ok: voices !== null, voices: voices?.length ?? 0 },
      mcp: {
        enabled: getSetting(db, 'mcp') !== 'off',
        clients: db.prepare('SELECT name, version, calls, last_tool AS lastTool, last_seen AS lastSeen, blocked FROM mcp_client ORDER BY last_seen DESC, name').all(),
      },
    });
  });
  // รับเฉพาะที่อยู่ในเครื่องนี้ บทจะไม่ถูกส่งออกไปที่อื่น
  app.post('/api/connections/engine', (req, res) => {
    const url = localUrl.parse(req.body?.url).replace(/\/$/, '');
    setSetting(db, 'voicestudio', url);
    res.json({ url });
  });
  app.post('/api/connections/mcp', (req, res) => {
    const { enabled } = z.object({ enabled: z.boolean() }).parse(req.body);
    setSetting(db, 'mcp', enabled ? 'on' : 'off');
    res.json({ enabled });
  });
  app.post('/api/connections/clients', (req, res) => {
    const c = z.object({ name: z.string().min(1).max(80), blocked: z.boolean().optional(), remove: z.boolean().optional() }).parse(req.body);
    if (c.remove) db.prepare('DELETE FROM mcp_client WHERE name = ?').run(c.name);
    else if (c.blocked !== undefined) db.prepare('UPDATE mcp_client SET blocked = ? WHERE name = ?').run(c.blocked ? 1 : 0, c.name);
    res.json({ ok: true });
  });
}

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { Express } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { mcpCaller } from './connections.ts';
import { z } from 'zod';

const id = z.number().int().positive();

// เครื่องมือ MCP เรียก API ของแอปเอง กติกาตรวจข้อมูลจึงเป็นชุดเดียวกับหน้าเว็บ
// ไม่มีเครื่องมืออนุมัติเสียง การอนุมัติเป็นของเจ้าของงานเท่านั้น
function build(base: string) {
  const server = new McpServer({ name: 'll-voice-studio', version: '0.1.0' });
  const call = async (path: string, body?: unknown) => {
    const res = await fetch(base + path, body === undefined ? undefined : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return { content: [{ type: 'text' as const, text: await res.text() }], isError: !res.ok };
  };
  const tool = <S extends z.ZodRawShape>(name: string, description: string, inputSchema: S, run: (args: z.infer<z.ZodObject<S>>) => ReturnType<typeof call>) =>
    server.registerTool(name, { description, inputSchema }, run as never);

  tool('list_projects', 'List projects.', {}, () => call('/api/projects'));
  tool('get_project', 'Get a project with its stories and episodes.', { slug: z.string().regex(/^[a-z0-9-]+$/) }, (a) => call(`/api/projects/${a.slug}`));
  tool('get_episode', 'Get every segment of an episode: text, status, note.', { episode: id }, (a) => call(`/api/episodes/${a.episode}`));
  tool('list_voices', 'List the voices available in VoiceStudio.', {}, () => call('/api/voices'));
  tool('generate_voice', 'Queue a new voiceover take for one segment. It runs in the background and does not replace the current take.',
    { segment: id, profile: z.string().describe('voice profile id from list_voices') }, (a) => call(`/api/segments/${a.segment}/voice`, { profile: a.profile }));
  tool('get_jobs', 'Status of voiceover jobs.', {}, () => call('/api/jobs'));
  tool('get_takes', 'List the takes of a segment.', { segment: id }, (a) => call(`/api/segments/${a.segment}/takes`));
  tool('use_take', 'Make a take current. This clears the approval of the segment; do it only when the user asks.',
    { segment: id, take: id }, (a) => call(`/api/segments/${a.segment}/take`, { take: a.take }));
  tool('request_fix', 'Mark a segment as needing a fix, with a note. This clears its approval.',
    { segment: id, note: z.string().min(1).max(500) }, (a) => call(`/api/segments/${a.segment}`, { status: 'fix', note: a.note }));
  return server;
}

export function mcpRoutes(app: Express, db: DatabaseSync) {
  app.all('/mcp', async (req, res) => {
    // โปรแกรม AI ไม่ส่ง Origin ถ้ามีแปลว่ามาจากหน้าเว็บ ไม่รับ
    if (req.headers.origin) return void res.status(403).json({ error: 'origin' });
    if (req.method !== 'POST') return void res.status(405).set('allow', 'POST').end();
    const caller = mcpCaller(db, req);
    if (!caller.allowed) return void res.status(403).json({ error: 'mcpOff' });
    // โปรแกรมจะส่งค่านี้กลับมาทุกคำขอ ใช้จำว่าเป็นใคร
    if (caller.init) res.setHeader('mcp-session-id', encodeURIComponent(caller.name));
    const server = build(`http://${req.headers.host}`);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on('close', () => { void transport.close(); void server.close(); });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  });
}

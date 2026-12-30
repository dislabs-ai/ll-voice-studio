import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { importEpisode } from '../server/import.ts';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { toSpoken } from '../server/voice.ts';

// VoiceStudio จำลอง: ส่งเสียงบี๊บกลับแทนการพากย์จริง
async function fakeStudio() {
  const wav = execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=duration=1', '-f', 'wav', '-'], { maxBuffer: 1e7 });
  const fake = createServer((req, res) => {
    if (req.url === '/profiles') return void res.end(JSON.stringify([{ id: 'p2', name: 'คนอื่น', language: 'Thai', kind: 'clone' }]));
    req.resume().on('end', () => res.end(req.url === '/generate' ? wav : JSON.stringify({ text: 'หนึ่ง' })));
  });
  fake.listen(0, '127.0.0.1');
  await new Promise((r) => fake.once('listening', r));
  fake.unref();
  return `http://127.0.0.1:${(fake.address() as AddressInfo).port}`;
}
import { createApp } from '../server/app.ts';
import { openDb } from '../server/db.ts';

const sql = (f: string) => readFileSync(new URL(`../db/${f}`, import.meta.url), 'utf8');
let url = '';
let close = () => {};
const dir = mkdtempSync(path.join(tmpdir(), 'llp-'));
let db: ReturnType<typeof openDb>;
before(async () => {
  db = openDb(':memory:', sql('schema.sql'), sql('master.sql'));
  const app = createApp(db, undefined, dir, await fakeStudio());
  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  close = () => server.close();
});
after(() => close());

const get = async (p: string) => (await fetch(url + p)).json();
const post = (body: unknown, type = 'application/json') =>
  fetch(`${url}/api/projects`, { method: 'POST', headers: { 'content-type': type }, body: JSON.stringify(body) });

test('master แสดง 37 หมวดหลักตามภาษา', async () => {
  const th = await get('/api/master?scheme=topic&lang=th');
  assert.equal(th.length, 37);
  assert.ok(th.some((x: { name: string }) => x.name === 'ยานยนต์'));
  assert.equal((await get('/api/master?scheme=topic&lang=en')).length, 37);
});

test('หมวดย่อยที่ไม่มีคำแปลใช้ภาษาอังกฤษแทน', async () => {
  const sub = await get('/api/master?scheme=topic&lang=th&parent=150');
  assert.ok(sub.some((x: { name: string }) => x.name === 'Amusement and Theme Parks'));
});

test('เพิ่มโครงการ กันรหัสซ้ำ ข้อมูลผิด และฟอร์มข้ามเว็บ', async () => {
  assert.equal((await post({ slug: 'll', name: 'LL' })).status, 201);
  assert.equal((await post({ slug: 'll', name: 'LL' })).status, 409);
  assert.equal((await post({ slug: 'Bad Slug', name: 'x' })).status, 400);
  assert.equal((await post({ slug: 'a', name: 'a' }, 'text/plain')).status, 415);
  assert.equal((await get('/api/projects')).length, 1);
});

test('นำเข้าตอน ฟังเสียง และอนุมัติได้', async () => {
  const src = path.join(dir, 'src');
  mkdirSync(path.join(src, 'segments'), { recursive: true });
  writeFileSync(path.join(src, 'script.tsv'), '001\tหนึ่ง\n002\tสอง\n');
  writeFileSync(path.join(src, 'timing.tsv'), 'no\tstart\tend\n001\t0.00\t1.00\n002\t2.64\t3.00\n');
  writeFileSync(path.join(src, 'segments', '001.wav'), 'RIFF');
  const { episode } = importEpisode(db, dir, { project: 'll', story: 'LL01', title: 'เรื่อง', no: 1, folder: src });
  assert.throws(() => importEpisode(db, dir, { project: 'll', story: 'LL01', title: 'เรื่อง', no: 1, folder: src }));

  assert.equal((await get('/api/projects/ll')).episodes[0].voiced, 1);
  const [a, b] = (await get(`/api/episodes/${episode}`)).segments;
  assert.equal(a.pauseMs, 1640);
  assert.equal(await (await fetch(`${url}/api/assets/${a.assetId}`)).text(), 'RIFF');
  const set = (id: number, body: unknown) => fetch(`${url}/api/segments/${id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  assert.equal((await set(a.id, { status: 'approved' })).status, 200);
  assert.equal((await set(b.id, { status: 'approved' })).status, 422);
  assert.equal((await get('/api/projects/ll')).episodes[0].approved, 1);
});

test('เลือกเสียง พากย์ใหม่เป็นตัวเลือก แล้วค่อยกดใช้', async () => {
  const send = (p: string, body: unknown) => fetch(url + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const project = await get('/api/projects/ll');
  const episode = project.episodes[0].id;
  const [a] = (await get(`/api/episodes/${episode}`)).segments;
  assert.deepEqual((await get('/api/voices')).map((v: { name: string }) => v.name), ['คนอื่น']);
  assert.equal((await send(`/api/episodes/${episode}/voice`, { profile: 'p2' })).status, 200);
  assert.equal((await get(`/api/episodes/${episode}`)).narrator, 'p2');
  assert.equal((await send(`/api/segments/${a.id}/voice`, { profile: 'nope' })).status, 404);
  assert.equal((await send(`/api/segments/${a.id}/voice`, { profile: 'p2' })).status, 202);

  let r = await get(`/api/segments/${a.id}/takes`);
  for (let i = 0; i < 100 && r.pending; i++) {
    await new Promise((ok) => setTimeout(ok, 100));
    r = await get(`/api/segments/${a.id}/takes`);
  }
  assert.equal(r.error, null);
  const job = (await get('/api/jobs')).at(-1);
  assert.deepEqual([job.status, job.no, job.episodeNo, job.voice], ['done', 1, 1, 'คนอื่น']);
  assert.equal(r.takes.length, 2);
  assert.equal(r.takes[0].current, 1, 'เสียงเดิมยังใช้อยู่');
  assert.equal(r.takes[1].voice, 'คนอื่น');
  assert.equal((await send(`/api/segments/${a.id}/take`, { take: r.takes[1].id })).status, 200);
  const now = (await get(`/api/episodes/${episode}`)).segments[0];
  assert.equal(now.status, 'waiting');
  assert.equal(now.assetId, r.takes[1].assetId);
});

test('คำอ่านใช้สูตรเดียวกับ EP 2', () => {
  assert.equal(toSpoken('เก้าอี้ข้างๆ ฉัน'), 'เก้าอี้ข้างข้าง ฉัน');
  assert.equal(toSpoken('ประโยคที่ยาวพอ ประโยคถัดไปยาว'), 'ประโยคที่ยาวพอ [pause 50ms] ประโยคถัดไปยาว');
});

test('อนุมัติทั้งตอน ข้ามท่อนที่ให้แก้และท่อนไม่มีเสียง', async () => {
  const send = (p: string, body: unknown) => fetch(url + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const episode = (await get('/api/projects/ll')).episodes[0].id;
  const [a, b] = (await get(`/api/episodes/${episode}`)).segments;
  await send(`/api/segments/${a.id}`, { status: 'fix' });
  assert.deepEqual(await (await send(`/api/episodes/${episode}/approve`, {})).json(), { approved: 0 });
  await send(`/api/segments/${a.id}`, { status: 'waiting' });
  assert.deepEqual(await (await send(`/api/episodes/${episode}/approve`, {})).json(), { approved: 1 });
  const after = (await get(`/api/episodes/${episode}`)).segments;
  assert.equal(after[0].status, 'approved');
  assert.equal(after.find((s: { id: number }) => s.id === b.id).status, 'waiting');
});

test('แก้ข้อมูลโครงการ กันรหัสซ้ำ และไม่แตะเรื่องของโครงการอื่น', async () => {
  const send = (p: string, body: unknown) => fetch(url + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const [story] = (await get('/api/projects/ll')).stories;
  await post({ slug: 'other', name: 'อื่น' });
  assert.equal((await send('/api/projects/ll', { slug: 'other', name: 'x' })).status, 409);
  assert.equal((await send('/api/projects/other', { slug: 'other', name: 'อื่น', stories: [{ id: story.id, title: 'ยึด', synopsis: '' }] })).status, 200);
  assert.equal((await get('/api/projects/ll')).stories[0].title, story.title);
  assert.equal((await send('/api/projects/ll', { slug: 'll2', name: 'ใหม่', stories: [{ id: story.id, title: 'ชื่อใหม่', synopsis: 'ย่อ' }] })).status, 200);
  const now = await get('/api/projects/ll2');
  assert.deepEqual([now.name, now.stories[0].title, now.stories[0].synopsis], ['ใหม่', 'ชื่อใหม่', 'ย่อ']);
});

test('ตรวจความพร้อมของระบบ', async () => {
  const s = await get('/api/system');
  assert.deepEqual(s.checks.map((c: { id: string }) => c.id), ['ffmpeg', 'ffprobe', 'voicestudio', 'voices', 'disk']);
  assert.ok(s.checks.slice(0, 4).every((c: { ok: boolean }) => c.ok));
});

test('เลือกข้อมูลหลักให้โครงการ และกันรหัสที่ไม่มีจริง', async () => {
  const send = (body: unknown) => fetch(`${url}/api/projects/ll2`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const base = { slug: 'll2', name: 'ใหม่' };
  assert.equal((await send({ ...base, master: [{ scheme: 'format', code: 'nope' }] })).status, 400);
  assert.equal((await send({ ...base, master: [{ scheme: 'format', code: 'audio_story' }, { scheme: 'topic', code: '1' }] })).status, 200);
  await send(base);
  const saved = (await get('/api/projects/ll2?lang=th')).master;
  assert.deepEqual(saved.map((m: { name: string }) => m.name), ['นิยายเสียง', 'ยานยนต์']);
});

test('ฐานข้อมูลรุ่นเก่าอัปเกรดได้', async () => {
  const file = path.join(dir, 'old.db');
  const old = openDb(file, sql('schema.sql'), sql('master.sql'));
  old.exec("DROP TABLE project_master; PRAGMA user_version = 1; INSERT INTO project(slug, name) VALUES ('keep', 'k')");
  old.close();
  const upgraded = openDb(file, sql('schema.sql'), sql('master.sql'));
  assert.equal((upgraded.prepare('SELECT count(*) AS n FROM project').get() as { n: number }).n, 1);
  assert.equal((upgraded.prepare('SELECT count(*) AS n FROM project_master').get() as { n: number }).n, 0);
});

test('เชื่อมต่อผ่าน MCP ได้ ไม่มีเครื่องมืออนุมัติ และไม่รับคำขอจากหน้าเว็บ', async () => {
  const client = new Client({ name: 'test', version: '1' });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${url}/mcp`)));
  const names = (await client.listTools()).tools.map((t) => t.name);
  assert.ok(names.includes('generate_voice'));
  assert.ok(!names.some((n) => n.includes('approve')));
  const res = await client.callTool({ name: 'list_projects', arguments: {} }) as { content: { text: string }[] };
  assert.ok(JSON.parse(res.content[0].text).some((p: { slug: string }) => p.slug === 'll2'));
  await client.close();
  const web = await fetch(`${url}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://example.com' }, body: '{}' });
  assert.equal(web.status, 403);
});

test('เพิ่มตอนจากบทที่วาง แล้วพากย์ครั้งแรกใช้เสียงนั้นทันที', async () => {
  const send = (p: string, body: unknown) => fetch(url + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  await post({ slug: 'fresh', name: 'ใหม่' });
  const body = { story: null, title: 'เรื่องแรก', no: 1, script: 'หนึ่ง\nสอง\n\nสาม\n' };
  assert.equal((await send('/api/projects/fresh/episodes', { ...body, title: '' })).status, 400);
  const made = await (await send('/api/projects/fresh/episodes', body)).json();
  assert.equal(made.segments, 3);
  const [story] = (await get('/api/projects/fresh')).stories;
  assert.equal((await send('/api/projects/fresh/episodes', { ...body, story: story.id })).status, 409);
  const segments = (await get(`/api/episodes/${made.episode}`)).segments;
  assert.deepEqual(segments.map((s: { scene: number }) => s.scene), [1, 1, 2]);
  await send(`/api/segments/${segments[0].id}/voice`, { profile: 'p2' });
  let r = await get(`/api/segments/${segments[0].id}/takes`);
  for (let i = 0; i < 100 && r.pending; i++) {
    await new Promise((done) => setTimeout(done, 100));
    r = await get(`/api/segments/${segments[0].id}/takes`);
  }
  assert.equal(r.takes[0].current, 1);
});

test('หน้าเชื่อมต่อ: เห็นว่าใครต่ออยู่ พัก ปิด และแก้ที่อยู่เครื่องยนต์ได้', async () => {
  const send = (p: string, body: unknown) => fetch(url + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const open = async () => {
    const client = new Client({ name: 'my-ai', version: '2' });
    await client.connect(new StreamableHTTPClientTransport(new URL(`${url}/mcp`)));
    return client;
  };
  const client = await open();
  await client.callTool({ name: 'list_projects', arguments: {} });
  let c = await get('/api/connections');
  const mine = c.mcp.clients.find((x: { name: string }) => x.name === 'my-ai');
  assert.deepEqual([mine.version, mine.calls, mine.lastTool], ['2', 1, 'list_projects']);
  assert.equal(c.engine.ok, true);

  await send('/api/connections/clients', { name: 'my-ai', blocked: true });
  await assert.rejects(client.listTools());
  await send('/api/connections/clients', { name: 'my-ai', blocked: false });
  await client.listTools();
  await send('/api/connections/mcp', { enabled: false });
  await assert.rejects(open());
  await send('/api/connections/mcp', { enabled: true });
  await client.close();

  assert.equal((await send('/api/connections/engine', { url: 'http://example.com' })).status, 400);
  const before = c.engine.url;
  assert.equal((await send('/api/connections/engine', { url: 'http://127.0.0.1:1' })).status, 200);
  c = await get('/api/connections');
  assert.deepEqual([c.engine.url, c.engine.ok], ['http://127.0.0.1:1', false]);
  await send('/api/connections/engine', { url: before });
});

test('ปกโครงการ: ใส่ เปลี่ยน เอาออก และรับเฉพาะ JPEG', async () => {
  const send = (image: string | null) => fetch(`${url}/api/projects/fresh/cover`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ image }) });
  const jpeg = (byte: number) => `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, byte]).toString('base64')}`;
  assert.equal((await send(`data:image/jpeg;base64,${Buffer.from('<svg>').toString('base64')}`)).status, 400);
  assert.equal((await send(jpeg(1))).status, 200);
  assert.ok((await get('/api/projects')).find((p: { slug: string }) => p.slug === 'fresh').cover);
  assert.equal((await send(jpeg(2))).status, 200);
  assert.equal(Buffer.from(await (await fetch(`${url}/api/projects/fresh/cover`)).arrayBuffer())[3], 2);
  await send(null);
  assert.equal((await fetch(`${url}/api/projects/fresh/cover`)).status, 404);
  assert.equal((await get('/api/projects/fresh')).cover, null);
});

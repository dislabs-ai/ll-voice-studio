import { mkdirSync } from 'node:fs';
import path from 'node:path';
import masterSql from '../db/master.sql';
import schemaSql from '../db/schema.sql';
import { openDb } from './db.ts';
import { importEpisode } from './import.ts';

const [project, story, no, title, folder] = process.argv.slice(2);
if (!folder) {
  console.error('ใช้: npm run import -- <โครงการ> <รหัสเรื่อง> <ตอน> <ชื่อเรื่อง> <โฟลเดอร์>');
  process.exit(1);
}
const dataDir = path.resolve(process.env.DATA_DIR ?? 'data');
mkdirSync(dataDir, { recursive: true });
const db = openDb(path.join(dataDir, 'll.db'), schemaSql, masterSql);
console.log(importEpisode(db, dataDir, { project: project!, story: story!, no: Number(no), title: title!, folder: path.resolve(folder),
  // ชื่อและรหัสเสียงใน VoiceStudio ของเสียงที่นำเข้า (ไม่ระบุก็ได้)
  voice: process.env.VOICE_ID ? { name: process.env.VOICE_NAME ?? process.env.VOICE_ID, profile: process.env.VOICE_ID } : undefined }));

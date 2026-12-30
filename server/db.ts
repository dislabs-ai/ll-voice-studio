import { DatabaseSync } from 'node:sqlite';

// ขั้นอัปเกรดฐานข้อมูลเดิม ลำดับที่ 0 คือรุ่น 1 -> 2
const MIGRATIONS = [
  `CREATE TABLE project_master (
     project_id INTEGER NOT NULL REFERENCES project(id),
     scheme TEXT NOT NULL,
     code TEXT NOT NULL,
     PRIMARY KEY (project_id, scheme, code),
     FOREIGN KEY (scheme, code) REFERENCES master(scheme, code)
   );`,
  `CREATE TABLE IF NOT EXISTS setting (key TEXT PRIMARY KEY, value TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS mcp_client (
     name TEXT PRIMARY KEY,
     version TEXT NOT NULL DEFAULT '',
     calls INTEGER NOT NULL DEFAULT 0,
     last_tool TEXT,
     last_seen TEXT NOT NULL DEFAULT (datetime('now')),
     blocked INTEGER NOT NULL DEFAULT 0
   );`,
  `CREATE TABLE IF NOT EXISTS project_cover (project_id INTEGER PRIMARY KEY REFERENCES project(id), file TEXT NOT NULL);`,
];
const VERSION = 1 + MIGRATIONS.length;

// สร้างโครงสร้างและข้อมูลหลักครั้งแรกในธุรกรรมเดียว พลาดแล้วไม่เหลือฐานข้อมูลครึ่งๆ
export function openDb(file: string, schemaSql: string, masterSql: string) {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys = ON');
  const { user_version } = db.prepare('PRAGMA user_version').get() as { user_version: number };
  if (user_version > VERSION) throw new Error(`ฐานข้อมูลใหม่กว่าแอป (รุ่น ${user_version})`);
  if (user_version === 0) {
    const master = masterSql.replace(/^(BEGIN|COMMIT);$/gm, '');
    db.exec(`BEGIN;\n${schemaSql}\n${master}\nPRAGMA user_version = 1;\nCOMMIT;`);
  }
  for (let v = Math.max(user_version, 1); v < VERSION; v++) {
    db.exec(`BEGIN;\n${MIGRATIONS[v - 1]}\nPRAGMA user_version = ${v + 1};\nCOMMIT;`);
  }
  return db;
}

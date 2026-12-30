import { mkdirSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import masterSql from '../db/master.sql';
import schemaSql from '../db/schema.sql';
import { createApp } from './app.ts';
import { openDb } from './db.ts';

export function start(dataDir: string, port: number, webDir: string): Promise<string> {
  mkdirSync(dataDir, { recursive: true });
  const db = openDb(path.join(dataDir, 'll.db'), schemaSql, masterSql);
  return new Promise((resolve, reject) => {
    const server = createApp(db, webDir, dataDir).listen(port, '127.0.0.1', (err?: Error) => {
      if (err) return reject(err);
      resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
    });
  });
}

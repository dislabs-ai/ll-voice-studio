// รวมสัญญาอนุญาตของไลบรารีที่ติดไปกับแอป -> THIRD-PARTY-NOTICES.md
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const read = (dir) => JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8'));
const find = (name, from) => {
  for (let d = from; ; d = path.dirname(d)) {
    const dir = path.join(d, 'node_modules', name);
    if (existsSync(path.join(dir, 'package.json'))) return dir;
    if (d === path.dirname(d)) return null;
  }
};
const root = import.meta.dirname;
// devDependencies ที่ถูกรวมเข้าไฟล์ build ต้องระบุเพิ่มเอง
const queue = [...Object.keys(read(root).dependencies), 'react', 'react-dom', 'tailwindcss', 'electron'].map((n) => [n, root]);
const seen = new Map();
while (queue.length) {
  const [name, from] = queue.shift();
  const dir = find(name, from);
  if (!dir) continue;
  const p = read(dir);
  const key = `${p.name} ${p.version}`;
  if (seen.has(key)) continue;
  const file = readdirSync(dir).find((f) => /^(licen[cs]e|copying)/i.test(f));
  seen.set(key, `## ${key} (${p.license ?? 'ไม่ระบุ'})\n\n${file ? '```\n' + readFileSync(path.join(dir, file), 'utf8').trim() + '\n```' : ''}`);
  // electron ดาวน์โหลดตัวรันแยก ไลบรารีที่ใช้ดาวน์โหลดไม่ได้ติดไปกับแอป
  if (p.name !== 'electron') for (const n of Object.keys(p.dependencies ?? {})) queue.push([n, dir]);
}
const head = `# Third-party notices

Master data (topics): IAB Tech Lab Content Taxonomy 3.1, licensed CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/). Thai names were added by this project.
`;
writeFileSync(path.join(root, 'THIRD-PARTY-NOTICES.md'), `${head}\n${[...seen.keys()].sort().map((k) => seen.get(k)).join('\n\n')}\n`);
console.log(`${seen.size} packages`);
const odd = [...seen.values()].map((v) => v.split('\n')[0]).filter((l) => !/\((MIT|ISC|BSD-2-Clause|BSD-3-Clause|Apache-2\.0|0BSD)\)$/.test(l));
if (odd.length) console.log('ตรวจเพิ่ม:', odd);

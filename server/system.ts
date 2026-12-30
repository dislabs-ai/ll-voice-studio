import { execFile } from 'node:child_process';
import { statfsSync } from 'node:fs';
import { promisify } from 'node:util';
import { tool, type Studio } from './voice.ts';

const run = promisify(execFile);

export type Check = { id: 'ffmpeg' | 'ffprobe' | 'voicestudio' | 'voices' | 'disk'; ok: boolean; detail: string };

async function version(name: 'ffmpeg' | 'ffprobe'): Promise<Check> {
  try {
    const { stdout } = await run(tool(name), ['-version'], { timeout: 10_000 });
    return { id: name, ok: true, detail: /version (\S+)/.exec(stdout)?.[1] ?? '' };
  } catch {
    return { id: name, ok: false, detail: '' };
  }
}

// ตรวจอย่างเดียว ไม่ติดตั้งหรือเปลี่ยนอะไรในเครื่อง
export async function checkSystem(dataDir: string, studio: Studio) {
  const voices = await studio.voices().catch(() => null);
  const disk = statfsSync(dataDir);
  const freeGb = Math.floor((disk.bavail * disk.bsize) / 1e9);
  const checks: Check[] = [
    await version('ffmpeg'),
    await version('ffprobe'),
    { id: 'voicestudio', ok: voices !== null, detail: '' },
    { id: 'voices', ok: Boolean(voices?.length), detail: voices ? String(voices.length) : '' },
    { id: 'disk', ok: freeGb >= 5, detail: `${freeGb} GB` },
  ];
  return { platform: process.platform, dataDir, checks };
}

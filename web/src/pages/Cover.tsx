import { useState } from 'react';
import { api } from '../api.ts';
import { button, errorText, type Text } from '../ui.ts';

export const coverUrl = (slug: string, cover: string) => `/api/projects/${slug}/cover?v=${encodeURIComponent(cover)}`;

// ย่อด้านยาวไม่เกิน 1000 px แล้วแปลงเป็น JPEG ก่อนส่ง
async function shrink(file: File) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1000 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

export function CoverField({ t, slug, initial }: { t: Text; slug: string; initial: string | null }) {
  const [cover, setCover] = useState(initial);
  const [error, setError] = useState('');
  const send = async (image: () => Promise<string | null>) => {
    try {
      const saved = await api<{ cover: string | null }>(`/api/projects/${slug}/cover`, { image: await image() });
      setCover(saved.cover);
      setError('');
    } catch (e) { setError(e instanceof DOMException ? t.badImage : errorText(t, e as Error)); }
  };
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{t.cover}</p>
      <div className="flex flex-wrap items-center gap-3">
        {cover
          ? <img src={coverUrl(slug, cover)} alt={t.cover} className="size-32 rounded-xl object-cover" />
          : <div className="flex size-32 items-center justify-center rounded-xl border-2 border-dashed border-slate-300 text-sm text-slate-400">{t.noCover}</div>}
        <label className={button}>{t.chooseImage}
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void send(() => shrink(file));
          }} />
        </label>
        {cover && <button type="button" className={button} onClick={() => send(async () => null)}>{t.removeCover}</button>}
      </div>
      <p className="text-sm text-slate-500">{t.coverHint}</p>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

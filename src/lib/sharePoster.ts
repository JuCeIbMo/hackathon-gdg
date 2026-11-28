import { Platform, Share } from 'react-native';
import type { PetCard } from '@/types';
import { SPECIES_LABEL } from '@/lib/labels';

export type ShareResult = 'shared' | 'downloaded' | 'copied' | 'error';

const TITLE = { lost: 'SE BUSCA', found: 'ENCONTRADA', adoption: 'EN ADOPCIÓN', resolved: 'RESUELTA' } as const;
const COLOR = { lost: '#DC2626', found: '#16A34A', adoption: '#2563EB', resolved: '#6B7280' } as const;

export function petLink(id: string): string {
  return typeof window !== 'undefined' ? `${window.location.origin}/pet/${id}` : `https://roquito.app/pet/${id}`;
}

export function petShareText(pet: PetCard): string {
  const head = pet.status === 'lost' ? `SE BUSCA a ${pet.name}` : pet.status === 'found' ? `Encontramos a ${pet.name}` : `${pet.name} busca hogar`;
  return `${head} · ${pet.location_text}. Ayúdanos a compartir 🐾 Roquito`;
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lineH: number, maxLines = 2) {
  const words = text.split(' ');
  let line = '';
  let n = 0;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, y + n * lineH);
      line = w;
      if (++n >= maxLines) return;
    } else line = test;
  }
  ctx.fillText(line, x, y + n * lineH);
}

/** Dibuja el cartel (1080×1350, formato vertical para estados/historias) y devuelve el PNG. */
export async function renderPoster(pet: PetCard): Promise<Blob | null> {
  const W = 1080;
  const H = 1350;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const color = COLOR[pet.status];
  const serif = 'Georgia, "Iowan Old Style", serif';
  ctx.fillStyle = '#FFFBEA';
  ctx.fillRect(0, 0, W, H);
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#1F1611';
  ctx.strokeRect(7, 7, W - 14, H - 14);
  ctx.fillStyle = color;
  ctx.font = `bold 150px ${serif}`;
  ctx.textAlign = 'center';
  ctx.fillText(TITLE[pet.status], W / 2, 190);
  // foto
  const px = 90, py = 235, pw = W - 180, ph = 640;
  ctx.fillStyle = '#EADFCF';
  ctx.fillRect(px, py, pw, ph);
  const img = pet.cover_url ? await loadImage(pet.cover_url) : null;
  if (img) {
    const r = Math.max(pw / img.width, ph / img.height);
    const sw = pw / r, sh = ph / r;
    ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, px, py, pw, ph);
  }
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#1F1611';
  ctx.strokeRect(px, py, pw, ph);
  // datos
  ctx.textAlign = 'left';
  ctx.fillStyle = '#1F1611';
  ctx.font = `bold 96px ${serif}`;
  ctx.fillText(pet.name.toUpperCase(), 90, 990);
  ctx.font = '44px system-ui, sans-serif';
  ctx.fillStyle = '#57493F';
  const sub = [SPECIES_LABEL[pet.species], pet.breed, pet.age].filter(Boolean).join(' · ');
  ctx.fillText(sub, 90, 1050);
  wrap(ctx, `📍 ${pet.location_text}`, 90, 1108, W - 180, 54);
  // contacto
  ctx.fillStyle = '#16A34A';
  ctx.fillRect(90, 1190, W - 180, 96);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 50px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`WhatsApp ${pet.contact_phone}`, W / 2, 1254);
  ctx.fillStyle = '#8A7B70';
  ctx.font = '30px system-ui, sans-serif';
  ctx.fillText(`Roquito · ${petLink(pet.id).replace(/^https?:\/\//, '')}`, W / 2, 1320);
  return new Promise((resolve) => {
    try {
      c.toBlob((b) => resolve(b), 'image/png');
    } catch {
      resolve(null);
    }
  });
}

/** Comparte el cartel: hoja de compartir con imagen si se puede; si no, descarga el PNG y copia el enlace. */
export async function sharePet(pet: PetCard): Promise<ShareResult> {
  const text = petShareText(pet);
  const url = petLink(pet.id);
  try {
    if (Platform.OS !== 'web') {
      await Share.share({ message: `${text}\n${url}` });
      return 'shared';
    }
    const blob = await renderPoster(pet);
    const nav = navigator as any;
    if (blob) {
      const file = new File([blob], `se-busca-${pet.name}.png`, { type: 'image/png' });
      if (nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file], text, url });
        return 'shared';
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      URL.revokeObjectURL(a.href);
      await nav.clipboard?.writeText(`${text}\n${url}`).catch(() => {});
      return 'downloaded';
    }
    if (nav.share) {
      await nav.share({ text, url });
      return 'shared';
    }
    await nav.clipboard?.writeText(`${text}\n${url}`);
    return 'copied';
  } catch (e: any) {
    return e?.name === 'AbortError' ? 'shared' : 'error';
  }
}

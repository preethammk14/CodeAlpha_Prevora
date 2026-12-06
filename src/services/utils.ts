import { Timestamp } from 'firebase/firestore';

export function formatRelativeTime(value: Timestamp | Date | undefined | null): string {
  if (!value) return 'just now';
  const date = value instanceof Timestamp ? value.toDate() : value;
  const diffSeconds = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));

  if (diffSeconds < 45) return 'just now';
  const minutes = Math.floor(diffSeconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;

  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}

export function toMillis(value: Timestamp | Date | undefined | null): number {
  if (!value) return 0;
  return value instanceof Timestamp ? value.toMillis() : value.getTime();
}

export function sanitizeExternalUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/src/assets/') || /^preset:[a-z]+$/.test(trimmed)) {
    return trimmed;
  }
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function sanitizeText(raw: string, maxLen: number): string {
  return raw.replace(/\r\n/g, '\n').trim().slice(0, maxLen);
}

export function validateUsername(username: string): string | null {
  const trimmed = username.trim();
  if (trimmed.length < 3) return 'Username must be at least 3 characters.';
  if (trimmed.length > 30) return 'Username must be 30 characters or fewer.';
  if (!/^[a-zA-Z0-9_.]+$/.test(trimmed)) {
    return 'Username can only use letters, numbers, underscores, and periods.';
  }
  return null;
}

/**
 * Extracts up to 10 unique lowercase hashtags from a caption.
 */
export function extractHashtags(caption: string): string[] {
  const matches = caption.match(/#[a-zA-Z0-9_]+/g) || [];
  const unique = Array.from(
    new Set(matches.map((tag) => tag.slice(1).toLowerCase().slice(0, 40)))
  ).filter(Boolean);
  return unique.slice(0, 10);
}

export type CropAspect = 'original' | '1:1' | '4:5';

export interface CompressedImageResult {
  blob: Blob;
  previewUrl: string;
  width: number;
  height: number;
}

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_RAW_FILE_BYTES = 10 * 1024 * 1024;

/**
 * Validates, optionally center-crops (square or 4:5), and compresses an image file.
 */
export async function compressImageFile(
  file: File,
  maxDimension = 1200,
  quality = 0.84,
  cropAspect: CropAspect = 'original'
): Promise<CompressedImageResult> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Please choose a JPEG, PNG, or WebP image.');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('Image must be smaller than 10 MB before compression.');
  }

  const imageBitmap = await createImageBitmap(file);
  const srcW = imageBitmap.width;
  const srcH = imageBitmap.height;

  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;

  if (cropAspect !== 'original') {
    const desiredRatio = cropAspect === '1:1' ? 1 : 4 / 5;
    const currentRatio = srcW / srcH;
    if (currentRatio > desiredRatio) {
      sw = Math.round(srcH * desiredRatio);
      sx = Math.round((srcW - sw) / 2);
    } else if (currentRatio < desiredRatio) {
      sh = Math.round(srcW / desiredRatio);
      sy = Math.round((srcH - sh) / 2);
    }
  }

  const scale = Math.min(1, maxDimension / Math.max(sw, sh));
  const targetWidth = Math.max(1, Math.round(sw * scale));
  const targetHeight = Math.max(1, Math.round(sh * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    imageBitmap.close();
    throw new Error('Unable to process image in this browser.');
  }

  ctx.drawImage(imageBitmap, sx, sy, sw, sh, 0, 0, targetWidth, targetHeight);
  imageBitmap.close();

  const outputType = file.type === 'image/png' ? 'image/jpeg' : file.type;
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Image compression failed.'));
      },
      outputType,
      quality
    );
  });

  const previewUrl = URL.createObjectURL(blob);
  return { blob, previewUrl, width: targetWidth, height: targetHeight };
}

export function getMonogramStyle(seed: string): { bg: string; fg: string } {
  const palettes = [
    { bg: 'bg-violet-500/15', fg: 'text-violet-600 dark:text-violet-300' },
    { bg: 'bg-pink-500/15', fg: 'text-pink-600 dark:text-pink-300' },
    { bg: 'bg-orange-500/15', fg: 'text-orange-600 dark:text-orange-300' },
    { bg: 'bg-sky-500/15', fg: 'text-sky-600 dark:text-sky-300' },
    { bg: 'bg-emerald-500/15', fg: 'text-emerald-600 dark:text-emerald-300' },
  ];
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return palettes[hash % palettes.length];
}

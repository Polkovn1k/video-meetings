import { extname } from 'path';

export const ALLOWED_AVATAR_TYPES: Record<string, string[]> = {
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.png': ['image/png'],
  '.webp': ['image/webp'],
};

export function isAllowedAvatarFile(originalName: string, mimeType: string): boolean {
  const ext = extname(originalName).toLowerCase();
  const allowedMimeTypes = ALLOWED_AVATAR_TYPES[ext];
  return allowedMimeTypes !== undefined && allowedMimeTypes.includes(mimeType);
}

export const ALLOWED_AVATAR_EXTENSIONS = Object.keys(ALLOWED_AVATAR_TYPES);

export const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024;

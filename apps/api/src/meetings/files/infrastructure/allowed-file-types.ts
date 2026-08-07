import { extname } from 'path';

export const ALLOWED_FILE_TYPES: Record<string, string[]> = {
  '.mp4': ['video/mp4'],
  '.mov': ['video/quicktime'],
  '.webm': ['video/webm'],
  '.mp3': ['audio/mpeg', 'audio/mp3'],
  '.wav': ['audio/wav', 'audio/x-wav', 'audio/wave', 'audio/vnd.wave'],
  '.m4a': ['audio/mp4', 'audio/x-m4a', 'audio/m4a'],
  '.pdf': ['application/pdf'],
  '.doc': ['application/msword'],
  '.docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  '.txt': ['text/plain'],
  '.pptx': ['application/vnd.openxmlformats-officedocument.presentationml.presentation'],
  '.xlsx': ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
};

export function isAllowedFile(originalName: string, mimeType: string): boolean {
  const ext = extname(originalName).toLowerCase();
  const allowedMimeTypes = ALLOWED_FILE_TYPES[ext];
  return allowedMimeTypes !== undefined && allowedMimeTypes.includes(mimeType);
}

export const ALLOWED_FILE_EXTENSIONS = Object.keys(ALLOWED_FILE_TYPES);

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
const ACCESS_TOKEN_STORAGE_KEY = 'accessToken';

export class ApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

interface AccessTokenResult {
  accessToken: string;
}

export interface MeetingResponse {
  id: string;
  title: string;
  date: string;
  participants: string[];
}

export interface MeetingFileResponse {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export const EMAIL_ALREADY_REGISTERED_MESSAGE = 'Этот email уже зарегистрирован';
export const INVALID_CREDENTIALS_MESSAGE = 'Неверный email или пароль';
export const MEETING_NOT_FOUND_MESSAGE = 'Встреча не найдена';

const AUTH_ERROR_MESSAGES = new Set(['Missing access token', 'Invalid access token']);

const ERROR_TRANSLATIONS: Record<string, string> = {
  'Email is already registered': EMAIL_ALREADY_REGISTERED_MESSAGE,
  'Invalid credentials': INVALID_CREDENTIALS_MESSAGE,
  'Meeting not found': MEETING_NOT_FOUND_MESSAGE,
  'File is required': 'Выберите файл для загрузки',
};

const UNSUPPORTED_FILE_TYPE_PATTERN = /^Unsupported file type\. Allowed formats: (.+)$/;
const FILE_TOO_LARGE_PATTERN = /^File exceeds the maximum allowed size of (\d+) bytes$/;

function translateMessage(message: string): string {
  const unsupportedTypeMatch = message.match(UNSUPPORTED_FILE_TYPE_PATTERN);
  if (unsupportedTypeMatch) {
    return `Неподдерживаемый формат файла. Разрешённые форматы: ${unsupportedTypeMatch[1]}`;
  }

  const tooLargeMatch = message.match(FILE_TOO_LARGE_PATTERN);
  if (tooLargeMatch) {
    return `Файл превышает максимально допустимый размер (${formatBytesForMessage(Number(tooLargeMatch[1]))})`;
  }

  return ERROR_TRANSLATIONS[message] ?? message;
}

function formatBytesForMessage(bytes: number): string {
  const units = ['Б', 'КБ', 'МБ', 'ГБ'];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${unitIndex === 0 ? value : value.toFixed(1)} ${units[unitIndex]}`;
}

export function isAuthError(error: unknown): boolean {
  return error instanceof ApiError && AUTH_ERROR_MESSAGES.has(error.message);
}

async function parseErrorMessage(response: Response): Promise<string> {
  const data = await response.json().catch(() => null);
  const message = Array.isArray(data?.message) ? data.message.join(', ') : data?.message;
  return message ? translateMessage(message) : 'Что-то пошло не так. Попробуйте ещё раз.';
}

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new ApiError(await parseErrorMessage(response));
  }

  return response.json() as Promise<T>;
}

async function getJson<T>(path: string, token: string): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) {
    throw new ApiError(await parseErrorMessage(response));
  }

  return response.json() as Promise<T>;
}

export function registerUser(email: string, password: string): Promise<AccessTokenResult> {
  return postJson<AccessTokenResult>('/auth/register', { email, password });
}

export function loginUser(email: string, password: string): Promise<AccessTokenResult> {
  return postJson<AccessTokenResult>('/auth/login', { email, password });
}

export function fetchMeetings(
  token: string,
  options?: { limit?: number },
): Promise<MeetingResponse[]> {
  const query = options?.limit ? `?limit=${options.limit}` : '';
  return getJson<MeetingResponse[]>(`/meetings${query}`, token);
}

export function fetchMeeting(token: string, meetingId: string): Promise<MeetingResponse> {
  return getJson<MeetingResponse>(`/meetings/${meetingId}`, token);
}

export function fetchMeetingFiles(
  token: string,
  meetingId: string,
): Promise<MeetingFileResponse[]> {
  return getJson<MeetingFileResponse[]>(`/meetings/${meetingId}/files`, token);
}

export async function uploadMeetingFile(
  token: string,
  meetingId: string,
  file: File,
): Promise<MeetingFileResponse> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch(`${API_URL}/meetings/${meetingId}/files`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });

  if (!response.ok) {
    throw new ApiError(await parseErrorMessage(response));
  }

  return response.json() as Promise<MeetingFileResponse>;
}

export async function deleteMeetingFile(
  token: string,
  meetingId: string,
  fileId: string,
): Promise<void> {
  const response = await fetch(`${API_URL}/meetings/${meetingId}/files/${fileId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) {
    throw new ApiError(await parseErrorMessage(response));
  }
}

export async function downloadMeetingFile(
  token: string,
  meetingId: string,
  fileId: string,
  fileName: string,
): Promise<void> {
  const response = await fetch(`${API_URL}/meetings/${meetingId}/files/${fileId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) {
    throw new ApiError(await parseErrorMessage(response));
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function getStoredAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
}

export function storeAccessToken(token: string): void {
  localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, token);
}

export function clearAccessToken(): void {
  localStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
}

export function getEmailFromAccessToken(token: string): string | null {
  const payload = token.split('.')[1];
  if (!payload) return null;

  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(base64);
    const decoded: unknown = JSON.parse(json);
    return typeof decoded === 'object' && decoded !== null && 'email' in decoded
      ? String((decoded as { email: unknown }).email)
      : null;
  } catch {
    return null;
  }
}

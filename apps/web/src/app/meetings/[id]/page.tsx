'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Card, Chip, Skeleton } from '@heroui/react';
import {
  ApiError,
  clearAccessToken,
  fetchMeeting,
  fetchMeetingFiles,
  getStoredAccessToken,
  isAuthError,
  type MeetingFileResponse,
  type MeetingResponse,
} from '@/lib/api';
import { dateFormatter } from '@/lib/format';

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  const units = ['КБ', 'МБ', 'ГБ'];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(1)} ${units[unitIndex]}`;
}

export default function MeetingPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const meetingId = params.id;

  const [hydrated, setHydrated] = useState(false);
  const [meeting, setMeeting] = useState<MeetingResponse | null>(null);
  const [meetingError, setMeetingError] = useState<string | null>(null);
  const [files, setFiles] = useState<MeetingFileResponse[] | null>(null);
  const [filesError, setFilesError] = useState<string | null>(null);
  const [loadedMeetingId, setLoadedMeetingId] = useState(meetingId);
  const token = hydrated ? getStoredAccessToken() : null;

  if (meetingId !== loadedMeetingId) {
    setLoadedMeetingId(meetingId);
    setMeeting(null);
    setMeetingError(null);
    setFiles(null);
    setFilesError(null);
  }

  useEffect(() => {
    queueMicrotask(() => setHydrated(true));
  }, []);

  useEffect(() => {
    if (!hydrated) return;

    if (!token) {
      router.replace('/login');
      return;
    }

    fetchMeeting(token, meetingId)
      .then((data) => {
        setMeeting(data);
      })
      .catch((fetchError) => {
        if (isAuthError(fetchError)) {
          clearAccessToken();
          router.replace('/login');
          return;
        }
        setMeetingError(
          fetchError instanceof ApiError
            ? fetchError.message
            : 'Не удалось загрузить встречу. Попробуйте ещё раз.',
        );
      });

    fetchMeetingFiles(token, meetingId)
      .then((data) => {
        setFiles(data);
      })
      .catch((fetchError) => {
        if (isAuthError(fetchError)) {
          clearAccessToken();
          router.replace('/login');
          return;
        }
        setFilesError('Не удалось загрузить вложения. Попробуйте ещё раз.');
      });
  }, [router, hydrated, token, meetingId]);

  if (!hydrated || !token) {
    return null;
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-8 px-4 py-12">
      <header className="flex flex-col gap-2">
        <Link href="/" className="text-sm text-muted hover:underline">
          ← Ко всем встречам
        </Link>

        {meetingError ? (
          <p role="alert" className="text-sm text-danger">
            {meetingError}
          </p>
        ) : null}

        {!meetingError && meeting === null ? (
          <div className="flex flex-col gap-2 py-2">
            <Skeleton className="h-6 w-2/5 rounded" />
            <Skeleton className="h-4 w-1/3 rounded" />
          </div>
        ) : null}

        {meeting ? (
          <>
            <h1 className="text-xl font-semibold">{meeting.title}</h1>
            <p className="text-sm text-muted">{dateFormatter.format(new Date(meeting.date))}</p>
            {meeting.participants.length > 0 ? (
              <div className="flex flex-wrap gap-2 pt-1">
                {meeting.participants.map((participant) => (
                  <Chip key={participant} size="sm">
                    {participant}
                  </Chip>
                ))}
              </div>
            ) : null}
          </>
        ) : null}
      </header>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-medium">Вложения</h2>

        {filesError ? (
          <p role="alert" className="text-sm text-danger">
            {filesError}
          </p>
        ) : null}

        {!filesError && files === null ? (
          <div className="flex flex-col gap-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <Card key={index} className="w-full">
                <Card.Content className="flex flex-col gap-2 py-2">
                  <Skeleton className="h-4 w-2/5 rounded" />
                  <Skeleton className="h-3 w-1/4 rounded" />
                </Card.Content>
              </Card>
            ))}
          </div>
        ) : null}

        {files !== null && files.length === 0 ? (
          <Card className="w-full">
            <Card.Content className="py-6 text-center text-sm text-muted">
              К этой встрече пока не прикреплено ни одного файла
            </Card.Content>
          </Card>
        ) : null}

        {files !== null && files.length > 0 ? (
          <div className="flex flex-col gap-3">
            {files.map((file) => (
              <Card key={file.id} className="w-full">
                <Card.Content className="flex items-center justify-between gap-4 py-3">
                  <div className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-medium">{file.name}</span>
                    <span className="text-xs text-muted">
                      {formatFileSize(file.sizeBytes)} ·{' '}
                      {dateFormatter.format(new Date(file.uploadedAt))}
                    </span>
                  </div>
                </Card.Content>
              </Card>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}

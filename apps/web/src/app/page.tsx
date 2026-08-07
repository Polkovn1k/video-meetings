'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button, Card, Chip, Skeleton } from '@heroui/react';
import {
  ApiError,
  clearAccessToken,
  fetchMeetings,
  getEmailFromAccessToken,
  getStoredAccessToken,
  type MeetingResponse,
} from '@/lib/api';

const RECENT_MEETINGS_LIMIT = 3;

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export default function Home() {
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);
  const [meetings, setMeetings] = useState<MeetingResponse[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const token = hydrated ? getStoredAccessToken() : null;
  const email = token ? getEmailFromAccessToken(token) : null;

  useEffect(() => {
    queueMicrotask(() => setHydrated(true));
  }, []);

  useEffect(() => {
    if (!hydrated) return;

    if (!token) {
      router.replace('/login');
      return;
    }

    fetchMeetings(token, { limit: RECENT_MEETINGS_LIMIT })
      .then((data) => {
        setMeetings(data);
      })
      .catch((fetchError) => {
        if (fetchError instanceof ApiError) {
          clearAccessToken();
          router.replace('/login');
          return;
        }
        setError('Не удалось загрузить встречи. Попробуйте ещё раз.');
      });
  }, [router, hydrated, token]);

  function onLogout() {
    clearAccessToken();
    router.push('/login');
  }

  if (!email) {
    return null;
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-8 px-4 py-12">
      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Видеовстречи</h1>
          <p className="text-sm text-muted">{email}</p>
        </div>
        <Button variant="secondary" onPress={onLogout}>
          Выйти
        </Button>
      </header>

      <section className="flex flex-col gap-4">
        <h2 className="text-lg font-medium">Последние встречи</h2>

        {error ? <p className="text-sm text-danger">{error}</p> : null}

        {!error && meetings === null ? (
          <div className="flex flex-col gap-3">
            {Array.from({ length: RECENT_MEETINGS_LIMIT }).map((_, index) => (
              <Card key={index} className="w-full">
                <Card.Content className="flex flex-col gap-2 py-2">
                  <Skeleton className="h-4 w-2/5 rounded" />
                  <Skeleton className="h-3 w-1/3 rounded" />
                </Card.Content>
              </Card>
            ))}
          </div>
        ) : null}

        {meetings !== null && meetings.length === 0 ? (
          <Card className="w-full">
            <Card.Content className="py-6 text-center text-sm text-muted">
              У вас пока нет созданных встреч
            </Card.Content>
          </Card>
        ) : null}

        {meetings !== null && meetings.length > 0 ? (
          <div className="flex flex-col gap-3">
            {meetings.map((meeting) => (
              <Link key={meeting.id} href={`/meetings/${meeting.id}`}>
                <Card className="w-full transition-colors hover:bg-muted/10">
                  <Card.Header>
                    <Card.Title>{meeting.title}</Card.Title>
                    <Card.Description>
                      {dateFormatter.format(new Date(meeting.date))}
                    </Card.Description>
                  </Card.Header>
                  {meeting.participants.length > 0 ? (
                    <Card.Content className="flex flex-wrap gap-2 pt-0">
                      {meeting.participants.map((participant) => (
                        <Chip key={participant} size="sm">
                          {participant}
                        </Chip>
                      ))}
                    </Card.Content>
                  ) : null}
                </Card>
              </Link>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}

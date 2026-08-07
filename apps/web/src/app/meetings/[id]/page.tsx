'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { AlertDialog, Button, Card, Chip, Skeleton, Spinner } from '@heroui/react';
import {
  ApiError,
  clearAccessToken,
  deleteMeetingFile,
  downloadMeetingFile,
  fetchMeeting,
  fetchMeetingFiles,
  getStoredAccessToken,
  isAuthError,
  uploadMeetingFile,
  type MeetingFileResponse,
  type MeetingResponse,
} from '@/lib/api';
import { dateFormatter, formatFileSize } from '@/lib/format';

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

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [downloadingFileId, setDownloadingFileId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const [confirmDeleteFileId, setConfirmDeleteFileId] = useState<string | null>(null);
  const [deletingFileId, setDeletingFileId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const fileAwaitingDelete = files?.find((file) => file.id === confirmDeleteFileId) ?? null;

  const loadedMeetingIdRef = useRef(loadedMeetingId);
  useEffect(() => {
    loadedMeetingIdRef.current = loadedMeetingId;
  }, [loadedMeetingId]);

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

  function handleFileInputChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !token) return;

    setUploading(true);
    setUploadError(null);

    uploadMeetingFile(token, meetingId, file)
      .then((uploaded) => {
        if (loadedMeetingIdRef.current !== meetingId) return;
        setFiles((current) => [uploaded, ...(current ?? [])]);
      })
      .catch((uploadFileError) => {
        if (isAuthError(uploadFileError)) {
          clearAccessToken();
          router.replace('/login');
          return;
        }
        if (loadedMeetingIdRef.current !== meetingId) return;
        setUploadError(
          uploadFileError instanceof ApiError
            ? uploadFileError.message
            : 'Не удалось загрузить файл. Попробуйте ещё раз.',
        );
      })
      .finally(() => {
        if (loadedMeetingIdRef.current !== meetingId) return;
        setUploading(false);
      });
  }

  function handleDownload(file: MeetingFileResponse) {
    if (!token) return;

    setDownloadingFileId(file.id);
    setDownloadError(null);

    downloadMeetingFile(token, meetingId, file.id, file.name)
      .catch((downloadFileError) => {
        if (isAuthError(downloadFileError)) {
          clearAccessToken();
          router.replace('/login');
          return;
        }
        setDownloadError('Не удалось скачать файл. Попробуйте ещё раз.');
      })
      .finally(() => setDownloadingFileId(null));
  }

  function handleDeleteConfirm() {
    if (!token || !confirmDeleteFileId) return;
    const fileId = confirmDeleteFileId;

    setDeletingFileId(fileId);
    setDeleteError(null);

    deleteMeetingFile(token, meetingId, fileId)
      .then(() => {
        if (loadedMeetingIdRef.current !== meetingId) return;
        setFiles((current) => current?.filter((file) => file.id !== fileId) ?? current);
        setConfirmDeleteFileId(null);
      })
      .catch((deleteFileError) => {
        if (isAuthError(deleteFileError)) {
          clearAccessToken();
          router.replace('/login');
          return;
        }
        if (loadedMeetingIdRef.current !== meetingId) return;
        setDeleteError('Не удалось удалить файл. Попробуйте ещё раз.');
      })
      .finally(() => {
        if (loadedMeetingIdRef.current !== meetingId) return;
        setDeletingFileId(null);
      });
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

        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              onChange={handleFileInputChange}
              disabled={isUploading}
              className="hidden"
            />
            <Button
              variant="secondary"
              isPending={isUploading}
              isDisabled={isUploading}
              onPress={() => fileInputRef.current?.click()}
            >
              {({ isPending }) => (
                <>
                  {isPending ? <Spinner color="current" size="sm" /> : null}
                  {isPending ? 'Загрузка…' : 'Загрузить файл'}
                </>
              )}
            </Button>
          </div>
          {uploadError ? (
            <p role="alert" className="text-sm text-danger">
              {uploadError}
            </p>
          ) : null}
        </div>

        {downloadError ? (
          <p role="alert" className="text-sm text-danger">
            {downloadError}
          </p>
        ) : null}

        {deleteError ? (
          <p role="alert" className="text-sm text-danger">
            {deleteError}
          </p>
        ) : null}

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
                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      variant="ghost"
                      isPending={downloadingFileId === file.id}
                      isDisabled={downloadingFileId === file.id}
                      onPress={() => handleDownload(file)}
                    >
                      {({ isPending }) => (isPending ? 'Скачивание…' : 'Скачать')}
                    </Button>
                    <Button
                      variant="danger"
                      isDisabled={deletingFileId === file.id}
                      onPress={() => {
                        setDeleteError(null);
                        setConfirmDeleteFileId(file.id);
                      }}
                    >
                      Удалить
                    </Button>
                  </div>
                </Card.Content>
              </Card>
            ))}
          </div>
        ) : null}
      </section>

      <AlertDialog>
        <AlertDialog.Backdrop
          isOpen={confirmDeleteFileId !== null}
          onOpenChange={(isOpen) => {
            if (!isOpen) setConfirmDeleteFileId(null);
          }}
        >
          <AlertDialog.Container>
            <AlertDialog.Dialog className="sm:max-w-[400px]">
              <AlertDialog.CloseTrigger />
              <AlertDialog.Header>
                <AlertDialog.Icon status="danger" />
                <AlertDialog.Heading>Удалить файл?</AlertDialog.Heading>
              </AlertDialog.Header>
              <AlertDialog.Body>
                <p>
                  Файл <strong>{fileAwaitingDelete?.name}</strong> будет удалён без возможности
                  восстановления.
                </p>
              </AlertDialog.Body>
              <AlertDialog.Footer>
                <Button
                  variant="tertiary"
                  isDisabled={deletingFileId !== null}
                  onPress={() => setConfirmDeleteFileId(null)}
                >
                  Отмена
                </Button>
                <Button
                  variant="danger"
                  isPending={deletingFileId !== null}
                  isDisabled={deletingFileId !== null}
                  onPress={handleDeleteConfirm}
                >
                  {({ isPending }) => (isPending ? 'Удаление…' : 'Удалить')}
                </Button>
              </AlertDialog.Footer>
            </AlertDialog.Dialog>
          </AlertDialog.Container>
        </AlertDialog.Backdrop>
      </AlertDialog>
    </div>
  );
}

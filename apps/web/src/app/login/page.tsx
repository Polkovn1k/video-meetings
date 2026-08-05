'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useState } from 'react';
import { Button, Card, FieldError, Form, Input, Label, TextField } from '@heroui/react';
import { ApiError, loginUser, storeAccessToken } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get('email') ?? '');
    const password = String(formData.get('password') ?? '');

    setIsSubmitting(true);
    try {
      const { accessToken } = await loginUser(email, password);
      storeAccessToken(accessToken);
      router.push('/');
    } catch (error) {
      setFormError(error instanceof ApiError ? error.message : 'Не удалось войти');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-linear-to-br from-accent/10 via-background to-background px-4 py-12">
      <Card className="w-full max-w-md">
        <Card.Header>
          <Card.Title>Вход</Card.Title>
          <Card.Description>Введите email и пароль, чтобы войти в аккаунт</Card.Description>
        </Card.Header>
        <Form onSubmit={onSubmit}>
          <Card.Content>
            <div className="flex flex-col gap-4">
              <TextField isRequired name="email" type="email">
                <Label>Email</Label>
                <Input placeholder="you@example.com" variant="secondary" autoComplete="email" />
                <FieldError />
              </TextField>

              <TextField isRequired name="password" type="password">
                <Label>Пароль</Label>
                <Input
                  placeholder="Ваш пароль"
                  variant="secondary"
                  autoComplete="current-password"
                />
                <FieldError />
              </TextField>

              {formError ? <p className="text-sm text-danger">{formError}</p> : null}
            </div>
          </Card.Content>
          <Card.Footer className="mt-2 flex flex-col gap-2">
            <Button className="w-full" isPending={isSubmitting} type="submit">
              {isSubmitting ? 'Вход...' : 'Войти'}
            </Button>
            <p className="text-center text-sm text-muted">
              Ещё нет аккаунта?{' '}
              <Link className="text-accent hover:underline" href="/register">
                Зарегистрироваться
              </Link>
            </p>
          </Card.Footer>
        </Form>
      </Card>
    </div>
  );
}

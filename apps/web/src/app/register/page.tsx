'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  Button,
  Card,
  Description,
  FieldError,
  Form,
  Input,
  Label,
  TextField,
} from '@heroui/react';
import {
  ApiError,
  EMAIL_ALREADY_REGISTERED_MESSAGE,
  registerUser,
  storeAccessToken,
} from '@/lib/api';
import Link from 'next/link';

export default function RegisterPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isPasswordMismatch = confirmPassword.length > 0 && confirmPassword !== password;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setEmailError(null);

    if (password !== confirmPassword) {
      setFormError('Пароли не совпадают');
      return;
    }

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get('email') ?? '');

    setIsSubmitting(true);
    try {
      const { accessToken } = await registerUser(email, password);
      storeAccessToken(accessToken);
      router.push('/');
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Не удалось зарегистрироваться';
      if (message === EMAIL_ALREADY_REGISTERED_MESSAGE) {
        setEmailError(message);
      } else {
        setFormError(message);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-linear-to-br from-accent/10 via-background to-background px-4 py-12">
      <Card className="w-full max-w-md">
        <Card.Header>
          <Card.Title>Создать аккаунт</Card.Title>
          <Card.Description>Введите email и пароль, чтобы зарегистрироваться</Card.Description>
        </Card.Header>
        <Form onSubmit={onSubmit}>
          <Card.Content>
            <div className="flex flex-col gap-4">
              <TextField
                isRequired
                isInvalid={!!emailError}
                name="email"
                type="email"
                onChange={() => setEmailError(null)}
              >
                <Label>Email</Label>
                <Input placeholder="you@example.com" variant="secondary" autoComplete="email" />
                {emailError ? <FieldError>{emailError}</FieldError> : <FieldError />}
              </TextField>

              <TextField
                isRequired
                minLength={6}
                name="password"
                type="password"
                value={password}
                onChange={setPassword}
              >
                <Label>Пароль</Label>
                <Input
                  placeholder="Минимум 6 символов"
                  variant="secondary"
                  autoComplete="new-password"
                />
                <Description>Не менее 6 символов</Description>
                <FieldError />
              </TextField>

              <TextField
                isRequired
                isInvalid={isPasswordMismatch}
                name="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={setConfirmPassword}
              >
                <Label>Подтверждение пароля</Label>
                <Input
                  placeholder="Повторите пароль"
                  variant="secondary"
                  autoComplete="new-password"
                />
                {isPasswordMismatch ? <FieldError>Пароли не совпадают</FieldError> : null}
              </TextField>

              {formError ? <p className="text-sm text-danger">{formError}</p> : null}
            </div>
          </Card.Content>
          <Card.Footer className="mt-2 flex flex-col gap-2">
            <Button className="w-full" isPending={isSubmitting} type="submit">
              {isSubmitting ? 'Регистрация...' : 'Зарегистрироваться'}
            </Button>
            <p className="text-center text-sm text-muted">
              Уже есть аккаунт?{' '}
              <Link className="text-accent hover:underline" href="/login">
                Войти
              </Link>
            </p>
          </Card.Footer>
        </Form>
      </Card>
    </div>
  );
}

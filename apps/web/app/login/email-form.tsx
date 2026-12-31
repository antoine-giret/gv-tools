'use client';

import { USERNAME_MAX_LENGTH } from '@repo/models';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import { Button, Input } from '../components';
import { ApiError, fetchApi } from '../utils/fetch-api';
import { getHomePath } from '../utils/native-app';

const sendErrors: Record<number, string> = {
  400: 'Cette adresse email ne semble pas valide.',
  429: 'Trop de codes demandés. Attendez une minute, ou réessayez dans une heure.',
};

const verifyErrors: Record<number, string> = {
  400: 'Ce code est incorrect.',
  410: "Ce code n'est plus valable. Demandez-en un nouveau.",
};

const getMessage = (error: Error, messages: Record<number, string>, fallback: string) =>
  (error instanceof ApiError && messages[error.status]) || fallback;

const postJson = (url: string, body: object) =>
  fetchApi(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

export function EmailForm({ signUp }: { signUp: boolean }) {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);

  const send = useMutation({
    mutationFn: () =>
      postJson('/api/login/email', signUp ? { email, username: username.trim() } : { email }),
    onSuccess: () => {
      setCode('');
      setCodeSent(true);
      verify.reset();
    },
  });
  const verify = useMutation({
    mutationFn: () => postJson('/api/login/email/verify', { code }),
    // A full load: the layout reads the new session
    onSuccess: () => window.location.assign(getHomePath()),
  });
  // Stays busy until the next page is loaded
  const verifying = verify.isPending || verify.isSuccess;

  const error = send.error
    ? getMessage(send.error, sendErrors, "L'email n'a pas pu être envoyé. Réessayez.")
    : verify.error && getMessage(verify.error, verifyErrors, 'La connexion a échoué. Réessayez.');
  const errorMessage = error && (
    <p className="text-sm text-red-700 dark:text-red-300" role="alert">
      {error}
    </p>
  );

  if (!codeSent)
    return (
      <form
        className="flex w-full flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!send.isPending) send.mutate();
        }}
      >
        {signUp && (
          <Input
            required
            autoComplete="nickname"
            id="signup-username"
            label="Pseudo"
            maxLength={USERNAME_MAX_LENGTH}
            onChange={setUsername}
            placeholder=""
            value={username}
          />
        )}
        <Input
          required
          autoComplete="email"
          id="login-email"
          label="Email"
          onChange={setEmail}
          placeholder=""
          type="email"
          value={email}
        />
        {errorMessage}
        <div className="flex justify-center">
          <Button
            disabled={send.isPending || !email.trim() || (signUp && !username.trim())}
            label="Recevoir un code"
            loading={send.isPending}
            type="submit"
          />
        </div>
      </form>
    );

  return (
    // The key keeps the email input from being reused, which would not take the focus
    <form
      className="flex w-full flex-col gap-4"
      key="code"
      onSubmit={(event) => {
        event.preventDefault();
        if (code.length === 6 && !verifying) {
          send.reset();
          verify.mutate();
        }
      }}
    >
      <p className="wrap-anywhere" role="status">
        Un email vient d'être envoyé à <strong>{email}</strong>. Le code qu'il contient est valable
        10&nbsp;minutes.
      </p>
      <Input
        autoFocus
        required
        autoComplete="one-time-code"
        id="login-code"
        inputMode="numeric"
        label="Code à 6 chiffres"
        // Not a max length, which would cut a code pasted with spaces
        onChange={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))}
        placeholder=""
        value={code}
      />
      {errorMessage}
      <div className="flex justify-center">
        <Button
          disabled={code.length !== 6 || verifying}
          label={signUp ? 'Créer mon compte' : 'Se connecter'}
          loading={verifying}
          type="submit"
        />
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <Button
          disabled={send.isPending || verifying}
          label="Renvoyer un code"
          loading={send.isPending}
          onClick={() => send.mutate()}
          size="sm"
          variant="text"
        />
        <Button
          disabled={send.isPending || verifying}
          label="Changer d'email"
          onClick={() => {
            setCodeSent(false);
            send.reset();
            verify.reset();
          }}
          size="sm"
          variant="text"
        />
      </div>
    </form>
  );
}

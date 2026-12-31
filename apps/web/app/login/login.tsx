'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useContext } from 'react';

import { Button } from '../components';
import { UserContext } from '../context';
import GuestPage from '../guards/guest';

import { EmailForm } from './email-form';

// The sign-in page, or the sign-up one
export function Login({
  error = false,
  googleEnabled,
  signUp = false,
}: {
  error?: boolean;
  googleEnabled: boolean;
  signUp?: boolean;
}) {
  const { sessionExpired } = useContext(UserContext);

  return (
    <GuestPage>
      <main
        className="flex scroll-mt-16 flex-col items-center justify-center grow p-6 outline-none"
        id="content"
        tabIndex={-1}
      >
        <div className="w-100 max-w-full flex flex-col items-center gap-6">
          <Image priority alt="" height={72} src="/logo.png" width={72} />
          {/* The header only shows the name on wider screens */}
          <p className="font-display text-[22px] font-semibold md:hidden">Mon activité vélo</p>
          <h1 className="font-display text-5xl font-extrabold leading-none text-center">
            {signUp ? 'Créer un compte' : <>En selle&nbsp;!</>}
          </h1>
          <p className="text-center text-muted">
            {signUp
              ? 'Choisissez un pseudo, puis saisissez le code reçu par email. Pas de mot de passe à retenir.'
              : 'Connectez-vous pour retrouver vos trajets, vos statistiques et vos voyages.'}
          </p>
          {sessionExpired && (
            <p className="text-center" role="alert">
              Votre session a expiré. Reconnectez-vous pour retrouver vos statistiques.
            </p>
          )}
          {error && (
            <p className="text-center text-red-700 dark:text-red-300" role="alert">
              La connexion a échoué. Réessayez.
            </p>
          )}
          <EmailForm signUp={signUp} />
          {googleEnabled && (
            <>
              <p className="text-sm text-muted">ou</p>
              <Button href="/api/login/google" label="Continuer avec Google" variant="outlined" />
            </>
          )}
          <p className="text-center text-sm">
            {signUp ? 'Déjà un compte ?' : 'Pas de compte, ou pas de code reçu ?'}{' '}
            <Link
              className="rounded-sm font-semibold text-accent underline outline-offset-2 outline-accent focus-visible:outline-2 pointer-coarse:py-3"
              href={signUp ? '/login' : '/signup'}
            >
              {signUp ? 'Connectez-vous' : 'Créez un compte'}
            </Link>
          </p>
        </div>
      </main>
    </GuestPage>
  );
}

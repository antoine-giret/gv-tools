'use client';

import Image from 'next/image';
import { useContext } from 'react';

import { Button } from '../components';
import { UserContext } from '../context';
import GuestPage from '../guards/guest';

export function Login({ error, googleEnabled }: { error: boolean; googleEnabled: boolean }) {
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
            En selle&nbsp;!
          </h1>
          <p className="text-center text-muted">
            Connectez-vous pour retrouver vos trajets, vos statistiques et vos voyages.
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
          <div className="flex flex-col gap-3">
            <Button href="/api/login" label="Se connecter avec Geovelo" />
            {googleEnabled && (
              <Button
                href="/api/login/google"
                label="Se connecter avec Google"
                variant="outlined"
              />
            )}
          </div>
        </div>
      </main>
    </GuestPage>
  );
}

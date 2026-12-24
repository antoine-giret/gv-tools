'use client';

import { ArrowLeftIcon } from '@phosphor-icons/react/ssr';
import Image from 'next/image';
import { useContext } from 'react';

import { Button, IconButton } from '../components';
import { UserContext } from '../context';
import GuestPage from '../guards/guest';
import { useIsNativeApp } from '../hooks/use-is-native-app';
import { ProfileShape } from '../landing/profile';

export function Login({ error, googleEnabled }: { error: boolean; googleEnabled: boolean }) {
  const { sessionExpired } = useContext(UserContext);
  const nativeApp = useIsNativeApp();

  return (
    <GuestPage>
      {/* The home page sends the app back here */}
      {!nativeApp && (
        <div className="absolute top-[calc(4rem+env(safe-area-inset-top))] left-0 px-3 pt-2 md:px-6">
          <IconButton href="/" Icon={ArrowLeftIcon} label="Retour à l'accueil" />
        </div>
      )}
      <div className="flex flex-col items-center justify-center grow p-6">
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
      </div>
      <div aria-hidden="true" className="relative h-48 shrink-0 md:h-72">
        <ProfileShape />
        {/* On the highest summit of the profile */}
        <span className="absolute bottom-[56%] left-3/4 size-4 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-foreground bg-record" />
      </div>
    </GuestPage>
  );
}

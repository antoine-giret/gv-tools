'use client';

import Image from 'next/image';
import { useContext } from 'react';

import { Button } from '../components';
import { UserContext } from '../context';
import GuestPage from '../guards/guest';

export default function LoginPage() {
  const { sessionExpired } = useContext(UserContext);

  return (
    <GuestPage>
      <div className="flex flex-col items-center justify-center grow p-6">
        <div className="w-100 max-w-full flex flex-col items-center gap-6">
          <Image priority alt="" className="dark:hidden" height={72} src="/logo.png" width={72} />
          <Image
            priority
            alt=""
            className="hidden dark:block"
            height={72}
            src="/logo-dark.png"
            width={72}
          />
          <h1 className="font-display text-5xl font-extrabold leading-none text-center">
            Mon activité vélo
          </h1>
          <p className="text-center text-muted">
            Connectez-vous avec votre compte Geovelo afin de visualiser votre activité vélo.
          </p>
          {sessionExpired && (
            <p className="text-center" role="alert">
              Votre session a expiré. Reconnectez-vous pour retrouver vos statistiques.
            </p>
          )}
          <Button href="/api/login" label="Se connecter avec Geovelo" />
        </div>
      </div>
    </GuestPage>
  );
}

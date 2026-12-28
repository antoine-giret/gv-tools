'use client';

import { CheckCircleIcon, SignOutIcon } from '@phosphor-icons/react/ssr';
import { TUser } from '@repo/models';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTheme } from 'next-themes';
import { useContext, useState } from 'react';

import { Button, Card, Select } from '../../components';
import { UserContext } from '../../context';
import PrivatePage from '../../guards/private';
import { fetchApi } from '../../utils/fetch-api';

import { Bikes } from './bikes';
import { Profile } from './profile';

const themeOptions = [
  { value: 'system', label: "Comme l'appareil" },
  { value: 'light', label: 'Clair' },
  { value: 'dark', label: 'Sombre' },
];

const errorMessages: Record<string, string> = {
  already_linked: 'Ce compte est déjà lié à un autre utilisateur.',
  failed: 'La liaison a échoué. Réessayez.',
};

export function Account({ error, googleEnabled }: { error?: string; googleEnabled: boolean }) {
  const { signedInUser, signOut } = useContext(UserContext);

  return (
    <PrivatePage>
      {signedInUser && (
        <div className="flex max-w-2xl flex-col gap-6 xl:grid xl:max-w-6xl xl:grid-cols-[20rem_minmax(0,1fr)] xl:grid-rows-[auto_auto_1fr]">
          <h1 className="font-display text-xl font-semibold text-muted xl:col-span-2">
            Mon compte
          </h1>
          <Profile user={signedInUser} />
          <div className="flex flex-col gap-6 xl:row-span-2">
            <Bikes user={signedInUser} />
            <section aria-labelledby="connections-title" className="flex flex-col gap-3">
              <h2 className="font-display text-2xl font-semibold" id="connections-title">
                Connexions externes
              </h2>
              {error && (
                <p className="text-red-700 dark:text-red-300" role="alert">
                  {errorMessages[error] ?? errorMessages.failed}
                </p>
              )}
              <Card>
                <div className="flex flex-col divide-y divide-line">
                  <GeoveloConnection user={signedInUser} />
                  {(googleEnabled || signedInUser.googleLinked) && (
                    <Connection
                      action={
                        !signedInUser.googleLinked && (
                          <Button
                            href="/api/login/google?mode=link"
                            label="Lier"
                            variant="outlined"
                          />
                        )
                      }
                      description="Pour vous connecter avec votre compte Google."
                      linked={signedInUser.googleLinked}
                      name="Google"
                    />
                  )}
                </div>
              </Card>
            </section>
          </div>
          <Appearance />
          {/* In the sidebar on a larger screen */}
          <div className="flex justify-center md:hidden">
            <Button Icon={SignOutIcon} label="Se déconnecter" onClick={signOut} variant="text" />
          </div>
          <p className="text-center text-sm text-muted md:hidden">
            © Giret {new Date().getFullYear()}
          </p>
        </div>
      )}
    </PrivatePage>
  );
}

// Rendered once the user is known, so in the browser: the stored theme can be read
function Appearance() {
  const { theme = 'system', setTheme } = useTheme();

  return (
    <section aria-labelledby="appearance-title" className="flex flex-col gap-3 xl:col-start-1">
      <h2 className="font-display text-2xl font-semibold" id="appearance-title">
        Apparence
      </h2>
      <Card>
        <div className="p-6">
          <Select
            id="theme"
            label="Thème"
            onChange={setTheme}
            options={themeOptions}
            value={theme}
          />
        </div>
      </Card>
    </section>
  );
}

function Connection({
  action,
  name,
  description,
  linked,
  children,
}: {
  // On the right of the description
  action?: React.ReactNode;
  // Below them
  children?: React.ReactNode;
  description: string;
  linked: boolean;
  name: string;
}) {
  return (
    <div className="flex flex-col gap-3 p-6">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <span className="flex items-center gap-2 font-semibold">
            {name}
            {linked && (
              <span className="flex items-center gap-1 text-sm font-normal text-accent">
                <CheckCircleIcon aria-hidden="true" className="size-4" />
                Lié
              </span>
            )}
          </span>
          <span className="text-sm text-muted">{description}</span>
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

function GeoveloConnection({ user }: { user: TUser }) {
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const {
    mutate: unlink,
    isPending,
    isError,
  } = useMutation({
    mutationFn: () => fetchApi(`/api/users/${user.id}/geovelo`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['user', user.id] }),
  });

  return (
    <Connection
      action={
        user.geoveloLinked ? (
          // Google is then the only way left to sign in
          user.googleLinked && (
            <Button
              disabled={isPending}
              label="Délier"
              onClick={() => {
                if (
                  window.confirm(
                    'Délier Geovelo ? Vos données sont conservées, mais ne seront plus synchronisées.',
                  )
                )
                  unlink();
              }}
              size="sm"
              variant="text"
            />
          )
        ) : user.geoveloId === null ? (
          <Button href="/api/login?mode=link" label="Lier" variant="outlined" />
        ) : (
          !confirming && (
            <Button label="Lier" onClick={() => setConfirming(true)} variant="outlined" />
          )
        )
      }
      description="Vos traces sont synchronisées avec Geovelo. Vos trajets domicile-travail sont importés une seule fois, puis gérés ici."
      linked={user.geoveloLinked}
      name="Geovelo"
    >
      {user.geoveloLinked && !user.googleLinked && (
        <p className="text-sm text-muted">Liez Google pour pouvoir délier Geovelo.</p>
      )}
      {isError && (
        <p className="text-sm text-red-700 dark:text-red-300" role="alert">
          La suppression du lien a échoué.
        </p>
      )}
      {!user.geoveloLinked && confirming && (
        <div aria-label="Relier Geovelo" className="flex flex-col gap-3" role="group">
          <p className="text-sm">
            Si vous liez un autre compte Geovelo que le précédent, que faire des données de l'ancien
            compte&nbsp;?
          </p>
          <div className="flex flex-wrap gap-3">
            <Button href="/api/login?mode=link&previous=keep" label="Les conserver" />
            <Button
              href="/api/login?mode=link&previous=delete"
              label="Les supprimer"
              variant="outlined"
            />
            <Button label="Annuler" onClick={() => setConfirming(false)} variant="text" />
          </div>
        </div>
      )}
    </Connection>
  );
}

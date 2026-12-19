'use client';

import { CheckCircleIcon, SignOutIcon, UserIcon } from '@phosphor-icons/react/ssr';
import { TUser } from '@repo/models';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Image from 'next/image';
import { useContext, useState } from 'react';

import { Button, Card } from '../../components';
import { UserContext } from '../../context';
import PrivatePage from '../../guards/private';
import { fetchApi } from '../../utils/fetch-api';

const errorMessages: Record<string, string> = {
  already_linked: 'Ce compte est déjà lié à un autre utilisateur.',
  failed: 'La liaison a échoué. Réessayez.',
};

export function Account({ error, googleEnabled }: { error?: string; googleEnabled: boolean }) {
  const { signedInUser, signOut } = useContext(UserContext);

  return (
    <PrivatePage>
      {signedInUser && (
        <div className="flex max-w-2xl flex-col gap-6">
          <h1 className="font-display text-xl font-semibold text-muted">Mon compte</h1>
          <Card>
            <div className="flex items-center gap-4 p-6">
              {signedInUser.profilePicture ? (
                <Image
                  alt=""
                  height={48}
                  src={signedInUser.profilePicture}
                  style={{ borderRadius: 24 }}
                  width={48}
                />
              ) : (
                <div className="flex size-12 items-center justify-center rounded-full bg-accent text-on-accent">
                  <UserIcon aria-hidden="true" className="size-6" />
                </div>
              )}
              <div className="flex min-w-0 flex-col">
                <span className="truncate font-semibold">{signedInUser.username}</span>
                {signedInUser.email && (
                  <span className="truncate text-muted">{signedInUser.email}</span>
                )}
              </div>
            </div>
          </Card>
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
                    description="Pour vous connecter avec votre compte Google."
                    linked={signedInUser.googleLinked}
                    name="Google"
                  >
                    {!signedInUser.googleLinked && (
                      <Button href="/api/login/google?mode=link" label="Lier" variant="outlined" />
                    )}
                  </Connection>
                )}
              </div>
            </Card>
          </section>
          <div className="flex">
            <Button
              Icon={SignOutIcon}
              label="Se déconnecter"
              onClick={signOut}
              variant="outlined"
            />
          </div>
        </div>
      )}
    </PrivatePage>
  );
}

function Connection({
  name,
  description,
  linked,
  children,
}: {
  children?: React.ReactNode;
  description: string;
  linked: boolean;
  name: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-6">
      <div className="flex flex-col">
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
      description="Vos traces et trajets domicile-travail sont synchronisés avec Geovelo."
      linked={user.geoveloLinked}
      name="Geovelo"
    >
      {user.geoveloLinked ? (
        // Google is then the only way left to sign in
        user.googleLinked ? (
          <div className="flex flex-col items-end gap-1">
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
              variant="text"
            />
            {isError && (
              <p className="text-sm text-red-700 dark:text-red-300" role="alert">
                La suppression du lien a échoué.
              </p>
            )}
          </div>
        ) : (
          <span className="text-sm text-muted">Liez Google pour pouvoir délier Geovelo.</span>
        )
      ) : user.geoveloId === null ? (
        <Button href="/api/login?mode=link" label="Lier" variant="outlined" />
      ) : confirming ? (
        <div aria-label="Relier Geovelo" className="flex w-full flex-col gap-3" role="group">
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
      ) : (
        <Button label="Lier" onClick={() => setConfirming(true)} variant="outlined" />
      )}
    </Connection>
  );
}

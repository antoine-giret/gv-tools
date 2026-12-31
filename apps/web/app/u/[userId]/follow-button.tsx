'use client';

import { UserPlusIcon } from '@phosphor-icons/react/ssr';
import { useRouter } from 'next/navigation';
import { useContext, useTransition } from 'react';

import { Button } from '../../components/button';
import { UserContext } from '../../context';
import { useChangeFollow } from '../../hooks/queries/use-follows';
import { ApiError } from '../../utils/fetch-api';
import type { TFollowStatus } from '../../utils/follows';

// Only rendered on the profile of someone else, for a signed-in user
export function FollowButton({
  name,
  publicId,
  status,
}: {
  name: string;
  publicId: string;
  status: TFollowStatus;
}) {
  const { signedInUser } = useContext(UserContext);
  const router = useRouter();
  // The server knows the new status, and what the profile now shows
  const [isRefreshing, startRefresh] = useTransition();
  const { mutate: change, isPending, error } = useChangeFollow(signedInUser, publicId);
  const disabled = isPending || isRefreshing || !signedInUser;
  const refresh = { onSettled: () => startRefresh(() => router.refresh()) };

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex flex-wrap items-center gap-3">
        {status === 'none' ? (
          <Button
            disabled={disabled}
            Icon={UserPlusIcon}
            label="Demander à suivre"
            onClick={() => change('ask', refresh)}
          />
        ) : (
          <>
            <span className="text-muted" role="status">
              {status === 'pending' ? 'Demande envoyée' : 'Vous suivez cette personne'}
            </span>
            <Button
              disabled={disabled}
              label={status === 'pending' ? 'Annuler la demande' : 'Se désabonner'}
              onClick={() => {
                if (
                  status === 'pending' ||
                  window.confirm(
                    `Ne plus suivre ${name} ? Il faudra une nouvelle demande pour revenir.`,
                  )
                )
                  change('unfollow', refresh);
              }}
              variant="outlined"
            />
          </>
        )}
      </div>
      {status === 'none' && signedInUser && !signedInUser.isPublic && (
        <p className="text-sm text-muted">
          Votre profil est privé, mais cette personne verra votre pseudo et votre avatar.
        </p>
      )}
      {error && (
        <p className="text-sm text-red-700 dark:text-red-300" role="alert">
          {error instanceof ApiError && error.status === 429
            ? 'Vous avez envoyé trop de demandes aujourd’hui. Réessayez demain.'
            : 'La modification a échoué. Réessayez.'}
        </p>
      )}
    </div>
  );
}

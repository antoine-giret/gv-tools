'use client';

import { useParams } from 'next/navigation';
import { useContext } from 'react';

import { PageHeader, Skeleton } from '../../../../components';
import { UserContext } from '../../../../context';
import PrivatePage from '../../../../guards/private';
import { useActivity } from '../../../../hooks/queries/use-interactions';
import type { TActivityKind } from '../../../../utils/feed';
import { ApiError } from '../../../../utils/fetch-api';
import { FeedCard } from '../../feed-card';

// A single entry of the feed with its comments, for its author and their followers
export default function ActivityPage() {
  const { signedInUser } = useContext(UserContext);
  // The API answers that any other kind is not found
  const activity = useParams<{ kind: TActivityKind; publicId: string }>();
  const { data: entry, error, isError } = useActivity(signedInUser, activity);

  return (
    <PrivatePage>
      <PageHeader
        back={{ href: '/dashboard/community', label: "Fil d'actualité" }}
        title={activity.kind === 'trip' ? 'Voyage' : 'Trace'}
      />
      <div className="max-w-2xl p-6">
        {entry ? (
          <FeedCard commentsOpen entry={entry} />
        ) : error instanceof ApiError && error.status === 404 ? (
          <p className="py-12 text-center text-muted">
            Cette activité n&apos;existe pas, ou n&apos;est pas partagée avec vous.
          </p>
        ) : isError ? (
          <p className="py-12 text-center" role="alert">
            Impossible de charger l&apos;activité. Vérifiez votre connexion et réessayez.
          </p>
        ) : (
          <Skeleton height="h-80" variant="rounded" width="w-full" />
        )}
      </div>
    </PrivatePage>
  );
}

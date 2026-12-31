'use client';

import { CheckIcon, ShareNetworkIcon } from '@phosphor-icons/react/ssr';
import { useContext, useEffect, useState } from 'react';

import { UserContext } from '../context';
import { shareLink } from '../utils/share';
import { getPageTitle } from '../utils/site';

import { Button } from './button';
import { IconButton } from './icon-button';

const texts = {
  profile: 'Découvrez mes traces et mes voyages à vélo :',
  trace: 'Découvrez ma trace à vélo :',
  trip: 'Découvrez mon voyage à vélo :',
};

// Shares a public page. Only shown to the user it belongs to
export function ShareButton({
  kind,
  label,
  name,
  path,
  userId,
}: {
  kind: keyof typeof texts;
  // Shown even on a phone, where the button is otherwise reduced to its icon
  label?: string;
  name: string;
  path: string;
  // The public one
  userId: string;
}) {
  const { signedInUser } = useContext(UserContext);
  const [status, setStatus] = useState<'copied' | 'failed' | null>(null);
  const copied = status === 'copied';

  useEffect(() => {
    if (!copied) return;

    const timeout = setTimeout(() => setStatus(null), 2000);
    return () => clearTimeout(timeout);
  }, [copied]);

  if (signedInUser?.publicId !== userId) return null;

  async function share() {
    try {
      const result = await shareLink({
        text: texts[kind],
        title: getPageTitle(name),
        url: `${window.location.origin}${path}`,
      });
      setStatus(result === 'copied' ? 'copied' : null);
    } catch (err) {
      console.error(err);
      setStatus('failed');
    }
  }

  const Icon = copied ? CheckIcon : ShareNetworkIcon;

  return (
    <div className="flex shrink-0 flex-col items-end">
      {!label && (
        <div className="sm:hidden">
          <IconButton Icon={Icon} label="Partager" onClick={() => void share()} />
        </div>
      )}
      <div className={label ? '' : 'hidden sm:block'}>
        <Button
          Icon={Icon}
          label={copied ? 'Lien copié' : (label ?? 'Partager')}
          onClick={() => void share()}
          variant="outlined"
        />
      </div>
      <span className="sr-only" role="status">
        {copied ? 'Lien copié' : ''}
      </span>
      {status === 'failed' && (
        <p className="max-w-32 text-right text-sm text-red-700 dark:text-red-300" role="alert">
          Le lien n&apos;a pas pu être copié.
        </p>
      )}
    </div>
  );
}

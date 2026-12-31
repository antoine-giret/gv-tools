import type { NextRequest } from 'next/server';

import { getUser } from '../../../utils/db';
import { sendEmail } from '../../../utils/email';
import { frontendUrl } from '../../login/sign-in';

// Without the name of the other person, who chose it: it could hold a message or a link
const texts = {
  accepted: {
    subject: 'Votre demande de suivi est acceptée',
    title: 'Votre demande de suivi est acceptée',
    intro: 'Vous pouvez maintenant voir les traces et les voyages que cette personne partage.',
    label: 'Voir ma communauté',
  },
  requested: {
    subject: 'Quelqu’un souhaite vous suivre',
    title: 'Quelqu’un souhaite vous suivre',
    intro: 'Une personne demande à voir les traces et les voyages que vous partagez.',
    label: 'Voir la demande',
  },
  commented: {
    subject: 'Nouveau commentaire sur votre activité',
    title: 'Vous avez reçu un commentaire',
    intro: 'Une personne qui vous suit a commenté une activité que vous partagez.',
    label: 'Voir les commentaires',
  },
};

// Sent after the response: a failure only leaves what the app shows
export async function sendCommunityEmail(
  request: NextRequest,
  userId: string,
  kind: keyof typeof texts,
  path = '/dashboard/community/relations',
) {
  try {
    const user = await getUser(userId);
    if (!user?.email || !user.communityEmails) return;

    const { label, ...text } = texts[kind];
    await sendEmail(
      user.email,
      {
        ...text,
        action: { label, url: frontendUrl(path, request).href },
        notes: [],
        settings: {
          label: 'Ne plus recevoir ces emails',
          url: frontendUrl('/dashboard/account', request).href,
        },
      },
      frontendUrl('/logo.png', request).href,
    );
  } catch (err) {
    console.error('Community email not sent', err);
  }
}

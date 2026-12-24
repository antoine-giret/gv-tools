import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { Landing } from './landing';
import { getHomePath, isNativeApp } from './utils/native-app';
import { getSignedInUserId } from './utils/session';

export const metadata: Metadata = {
  title: 'Mon activité vélo : vos trajets en chiffres et sur la carte',
  description:
    'Statistiques, heatmap, voyages et forfait mobilités durables, à partir de vos trajets Geovelo et de vos fichiers GPX.',
};

export default async function Home() {
  const userAgent = (await headers()).get('user-agent') ?? '';

  if (await getSignedInUserId()) redirect(getHomePath(userAgent));
  // The app is already installed: nothing to present
  if (isNativeApp(userAgent)) redirect('/login');

  return <Landing />;
}

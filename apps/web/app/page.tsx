import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';

import { Landing } from './landing';
import { getHomePath, isNativeApp } from './utils/native-app';
import { getSignedInUserId } from './utils/session';

export const metadata: Metadata = {
  title: { absolute: 'Mon activité vélo : vos trajets en chiffres et sur la carte' },
};

export default async function Home() {
  const userAgent = (await headers()).get('user-agent') ?? '';

  if (await getSignedInUserId()) redirect(getHomePath(userAgent));
  // The app is already installed: nothing to present
  if (isNativeApp(userAgent)) redirect('/login');

  return <Landing />;
}

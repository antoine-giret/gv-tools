import type { Metadata } from 'next';

import { Landing } from './landing';

export const metadata: Metadata = {
  title: { absolute: 'Mon activité vélo : vos trajets en chiffres et sur la carte' },
};

// Signed-in users and the Android app never get here: see proxy.ts
export default function Home() {
  return <Landing />;
}

import type { Metadata } from 'next';

import { isGoogleEnabled } from '../utils/google';

import { Login } from './login';

export const metadata: Metadata = {
  title: 'Connexion',
  description: 'Connectez-vous pour retrouver vos trajets, vos statistiques et vos voyages.',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return <Login error={!!(await searchParams).error} googleEnabled={isGoogleEnabled()} />;
}

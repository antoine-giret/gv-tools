import type { Metadata } from 'next';

import { isGoogleEnabled } from '../../utils/google';

import { Account } from './account';

export const metadata: Metadata = { title: 'Mon compte' };

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return <Account error={(await searchParams).error} googleEnabled={isGoogleEnabled()} />;
}

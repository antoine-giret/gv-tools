import { isGoogleEnabled } from '../../utils/google';

import { Account } from './account';

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return <Account error={(await searchParams).error} googleEnabled={isGoogleEnabled()} />;
}

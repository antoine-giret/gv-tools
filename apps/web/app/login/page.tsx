import { isGoogleEnabled } from '../utils/google';

import { Login } from './login';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return <Login error={!!(await searchParams).error} googleEnabled={isGoogleEnabled()} />;
}

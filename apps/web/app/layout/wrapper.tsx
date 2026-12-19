import { cookies } from 'next/headers';

import { Providers } from '../providers';
import { SESSION_COOKIE } from '../utils/cookies';
import { getSessionUserId } from '../utils/db';

import { Footer } from './footer';
import { Header } from './header';

export async function Wrapper({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  // Shown as signed out when the database is unreachable, rather than failing every page
  const userId = token
    ? await getSessionUserId(token).catch((err) => console.error('Session lookup failed', err))
    : undefined;

  return (
    <Providers sessionUserId={userId ?? undefined}>
      <div className="relative min-h-screen flex flex-col overflow-hidden">
        <Header />
        {children}
        <Footer />
      </div>
    </Providers>
  );
}

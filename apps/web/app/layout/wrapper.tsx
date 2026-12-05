import { cookies } from 'next/headers';

import { Providers } from '../providers';
import { USER_ID_COOKIE } from '../utils/cookies';

import { Footer } from './footer';
import { Header } from './header';

export async function Wrapper({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookiesStore = await cookies();

  return (
    <Providers cookiesStoreUserId={cookiesStore.get(USER_ID_COOKIE)?.value}>
      <div className="relative min-h-screen flex flex-col overflow-hidden">
        <Header />
        {children}
        <Footer />
      </div>
    </Providers>
  );
}

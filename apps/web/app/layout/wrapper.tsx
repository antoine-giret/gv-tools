import { Providers } from '../providers';
import { getSignedInUserId } from '../utils/session';

import { Footer } from './footer';
import { Header } from './header';

export async function Wrapper({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const userId = await getSignedInUserId();

  return (
    <Providers sessionUserId={userId ?? undefined}>
      <div className="relative min-h-screen flex flex-col overflow-clip">
        <Header />
        {children}
        <Footer />
      </div>
    </Providers>
  );
}

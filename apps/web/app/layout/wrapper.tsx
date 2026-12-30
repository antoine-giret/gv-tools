import { Providers } from '../providers';
import { getSignedInUserId } from '../utils/session';

import { Footer } from './footer';
import { Header } from './header';

export async function Wrapper({
  children,
  nativeApp,
}: Readonly<{
  children: React.ReactNode;
  nativeApp: boolean;
}>) {
  const userId = await getSignedInUserId();

  return (
    <Providers sessionUserId={userId ?? undefined}>
      <div className="relative min-h-screen flex flex-col overflow-clip">
        <a
          className="fixed top-[calc(0.75rem+env(safe-area-inset-top))] left-3 z-102 -translate-y-[calc(100%+0.75rem+env(safe-area-inset-top))] rounded-md bg-accent px-4 py-2 font-semibold text-on-accent outline-offset-2 outline-accent focus:translate-y-0 focus-visible:outline-2"
          href="#content"
        >
          Aller au contenu
        </a>
        <Header />
        {children}
        <Footer nativeApp={nativeApp} />
      </div>
    </Providers>
  );
}

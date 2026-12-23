import Image from 'next/image';

import { Nav } from './nav';

export function Header() {
  return (
    <>
      <div className="h-[calc(4rem+env(safe-area-inset-top))] shrink-0" />
      <div className="fixed top-0 left-0 w-full h-[calc(4rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] px-6 flex items-center justify-between border-b border-line bg-background z-101">
        <div className="shrink-0 flex items-center gap-3">
          <Image priority alt="" height={36} src="/logo.png" width={36} />
          <span className="font-display text-[22px] font-semibold sr-only md:not-sr-only">
            Mon activité vélo
          </span>
        </div>
        <Nav />
      </div>
    </>
  );
}

import Image from 'next/image';

import { Nav } from './nav';

export function Header() {
  return (
    <>
      <div className="h-16 shrink-0" />
      <div className="fixed top-0 left-0 w-full h-16 px-6 flex items-center justify-between border-b border-line bg-background z-100">
        <div className="shrink-0 flex items-center gap-3">
          <Image priority alt="" className="dark:hidden" height={40} src="/logo.png" width={40} />
          <Image
            priority
            alt=""
            aria-label="Mon activité vélo"
            className="hidden dark:block"
            height={40}
            src="/logo-dark.png"
            width={40}
          />
          <span className="font-display text-[22px] font-semibold hidden md:inline-block">
            Mon activité vélo
          </span>
        </div>
        <Nav />
      </div>
    </>
  );
}

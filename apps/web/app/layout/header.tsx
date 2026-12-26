'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useContext } from 'react';

import { UserContext } from '../context';
import { getHomePath } from '../utils/native-app';

import { Nav } from './nav';

export function Header() {
  const { signedInUser } = useContext(UserContext);

  return (
    <>
      <div className="h-[calc(4rem+env(safe-area-inset-top))] shrink-0" />
      <header className="fixed top-0 left-0 w-full h-[calc(4rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] px-6 flex items-center justify-between border-b border-line bg-background z-101">
        <Link
          className="min-h-control min-w-control shrink-0 flex items-center gap-3 rounded-md outline-offset-2 outline-accent focus-visible:outline-2"
          // Straight to the home of the user: through the redirect of proxy.ts, an empty home page shows first
          href={signedInUser ? getHomePath() : '/'}
        >
          <Image priority alt="" height={36} src="/logo.png" width={36} />
          <span className="font-display text-[22px] font-semibold sr-only md:not-sr-only">
            Mon activité vélo
          </span>
        </Link>
        <Nav />
      </header>
    </>
  );
}

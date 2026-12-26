'use client';

import { usePathname } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

const date = new Date();

export function Footer() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const { resolvedTheme: theme, setTheme } = useTheme();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  function toggleTheme() {
    setTheme(theme === 'light' ? 'dark' : 'light');
  }

  // The map of the recorder goes down to the bottom of the screen
  if (pathname === '/dashboard/record') return null;

  return (
    // On a phone, the navigation of the dashboard takes its place: the account page shows its content
    <div
      className={`h-[calc(4rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] shrink-0 px-6 flex items-center justify-center gap-3 text-muted ${pathname.startsWith('/dashboard') ? 'max-md:hidden' : ''}`}
    >
      <span className="text-sm">© Giret {date.getFullYear()}</span>
      {mounted && (
        <>
          <span className="text-sm">|</span>
          <a className="text-sm underline" href="#" onClick={toggleTheme}>
            {theme === 'dark' ? <>Thème clair</> : <>Thème sombre</>}
          </a>
        </>
      )}
    </div>
  );
}

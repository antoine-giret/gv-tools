'use client';

import { usePathname } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

const date = new Date();

export function Footer({ nativeApp }: { nativeApp: boolean }) {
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

  const inDashboard = pathname.startsWith('/dashboard');

  // The map of the recorder goes down to the bottom of the screen
  if (pathname === '/dashboard/record') return null;

  // The app shows the public pages without it, only keeping them above the system bar
  if (nativeApp && pathname.startsWith('/u/'))
    return <div className="h-[env(safe-area-inset-bottom)] shrink-0" />;

  return (
    // On a phone, the navigation of the dashboard takes its place: the account page shows its content.
    // On a larger screen, it is next to the sidebar
    <footer
      className={`h-[calc(4rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] shrink-0 px-6 flex items-center justify-center gap-3 text-muted ${inDashboard ? 'max-md:hidden md:ml-64' : ''}`}
    >
      <span className="text-sm">© Giret {date.getFullYear()}</span>
      {/* The account page has the theme of signed-in users */}
      {mounted && !inDashboard && (
        <>
          <span className="text-sm">|</span>
          <button
            className="cursor-pointer rounded-sm text-sm underline outline-offset-2 outline-accent focus-visible:outline-2 pointer-coarse:min-h-11"
            onClick={toggleTheme}
            type="button"
          >
            {theme === 'dark' ? <>Thème clair</> : <>Thème sombre</>}
          </button>
        </>
      )}
    </footer>
  );
}

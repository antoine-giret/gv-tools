'use client';

import {
  BicycleIcon,
  ChartBarIcon,
  CurrencyEurIcon,
  LinkIcon,
  MapTrifoldIcon,
  PathIcon,
  RecordIcon,
} from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useContext } from 'react';

import { Button } from '../components';
import { UserContext } from '../context';
import { useIsNativeApp } from '../hooks/use-is-native-app';

const recordItem = {
  Icon: RecordIcon,
  key: 'record',
  label: 'Enregistrer',
  path: '/dashboard/record',
};

const navItems = [
  { Icon: ChartBarIcon, key: 'stats', label: 'Stats', path: '/dashboard/stats' },
  { Icon: PathIcon, key: 'traces', label: 'Traces', path: '/dashboard/traces' },
  { Icon: MapTrifoldIcon, key: 'heatmap', label: 'Heatmap', path: '/dashboard/heatmap' },
  { Icon: BicycleIcon, key: 'trips', label: 'Voyages', path: '/dashboard/trips' },
  { Icon: CurrencyEurIcon, key: 'fmd', label: 'FMD', path: '/dashboard/fmd' },
];

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = usePathname();
  const { signedInUser } = useContext(UserContext);
  const nativeApp = useIsNativeApp();
  // Signed up with Google and never linked Geovelo: only the trips, the FMD and the recorder
  // work without it
  const withoutData =
    signedInUser?.geoveloId === null &&
    !['/dashboard/account', '/dashboard/fmd', '/dashboard/record', '/dashboard/trips'].includes(
      pathname,
    );

  // A trace or trip page shows its own header instead of the navigation
  if (/^\/dashboard\/(traces|trips)\/[^/]+$/.test(pathname))
    return <div className="flex min-w-0 grow flex-col">{children}</div>;

  return (
    <div className="flex flex-grow flex-col md:flex-row">
      <div className="hidden md:block w-64 shrink-0 border-r-1 border-line" />
      <div className="block md:hidden h-[50px] shrink-0" />
      <nav
        aria-label="Navigation du tableau de bord"
        className="fixed top-[calc(4rem+env(safe-area-inset-top))] left-0 z-100 flex w-full overflow-x-auto border-b-1 border-line bg-background md:w-64 md:flex-col md:overflow-visible md:border-b-0 md:bg-transparent md:py-3 md:pr-[1px]"
      >
        {(nativeApp ? [recordItem, ...navItems] : navItems).map(({ key, Icon, label, path }) => {
          const active = pathname === path;

          return (
            <Link
              aria-current={active ? 'page' : undefined}
              className={`flex shrink-0 items-center gap-3 border-b-2 px-6 py-3 md:w-full md:border-b-0 ${
                active
                  ? 'border-accent font-semibold text-accent'
                  : 'border-transparent text-muted hover:bg-subtle hover:text-foreground'
              }`}
              href={path}
              key={key}
            >
              <Icon aria-hidden="true" className="size-4" />
              <span className="text-md">{label}</span>
            </Link>
          );
        })}
      </nav>
      <div className={`grow flex flex-col min-w-0 ${pathname === recordItem.path ? '' : 'p-6'}`}>
        {withoutData ? <LinkGeoveloPrompt /> : children}
      </div>
    </div>
  );
}

function LinkGeoveloPrompt() {
  return (
    <div className="flex flex-col items-center gap-3 py-12">
      <LinkIcon aria-hidden="true" className="size-12 text-muted" />
      <div className="flex flex-col items-center">
        <span className="text-center font-display text-2xl font-semibold">
          Liez votre compte Geovelo
        </span>
        <span className="text-center text-muted">
          Vos trajets enregistrés avec Geovelo apparaîtront ici.
        </span>
      </div>
      <Button href="/api/login?mode=link" label="Lier mon compte Geovelo" />
    </div>
  );
}

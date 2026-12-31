'use client';

import {
  ChartBarIcon,
  CurrencyEurIcon,
  LinkIcon,
  PathIcon,
  RecordIcon,
  SignOutIcon,
  UploadSimpleIcon,
  UserIcon,
  UsersThreeIcon,
} from '@phosphor-icons/react/ssr';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useContext, useState } from 'react';

import { Button } from '../components';
import { UserContext } from '../context';
import { useFollows } from '../hooks/queries/use-follows';
import { useIsNativeApp } from '../hooks/use-is-native-app';
import { useSharedPeriodQuery } from '../hooks/use-period';

import { ImportDialog } from './traces/import-dialog';

const recordItem = {
  Icon: RecordIcon,
  key: 'record',
  label: 'Enregistrer',
  path: '/dashboard/record',
};

const navItems = [
  { Icon: ChartBarIcon, key: 'stats', label: 'Stats', path: '/dashboard/stats' },
  { Icon: PathIcon, key: 'rides', label: 'Sorties', path: '/dashboard/traces' },
  {
    Icon: UsersThreeIcon,
    key: 'community',
    label: 'Communauté',
    path: '/dashboard/community',
  },
  { Icon: CurrencyEurIcon, key: 'fmd', label: 'FMD', path: '/dashboard/fmd' },
];

// Behind a single item of the navigation, which opens the first one
const rideTabs = [
  { label: 'Traces', path: '/dashboard/traces' },
  { label: 'Heatmap', path: '/dashboard/heatmap' },
  { label: 'Voyages', path: '/dashboard/trips' },
];

const communityTabs = [
  { label: "Fil d'actualité", path: '/dashboard/community' },
  { label: 'Relations', path: '/dashboard/community/relations' },
];

const tabGroups = [
  { label: 'Sorties', tabs: rideTabs },
  { label: 'Communauté', tabs: communityTabs },
];

const accountPath = '/dashboard/account';

const isUnder = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(`${path}/`);

function getNavItemClassName(active: boolean) {
  return `relative flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 -outline-offset-2 outline-accent focus-visible:outline-2 md:h-auto md:w-full md:flex-none md:flex-row md:justify-start md:gap-3 md:px-6 md:py-3 ${
    active
      ? 'font-semibold text-accent'
      : 'font-medium text-muted hover:bg-subtle hover:text-foreground md:font-normal'
  }`;
}

// Nothing to show there without any trace. They share their period
const tracesPaths = ['/dashboard/stats', '/dashboard/traces', '/dashboard/heatmap'];

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = usePathname();
  const { signedInUser, signOut } = useContext(UserContext);
  const { data: follows } = useFollows(signedInUser);
  const requestsCount =
    follows?.filter(({ isFollower, status }) => isFollower && status === 'pending').length ?? 0;
  const nativeApp = useIsNativeApp();
  const periodQuery = useSharedPeriodQuery(tracesPaths.includes(pathname));

  const tabGroup = tabGroups.find(({ tabs }) => tabs.some(({ path }) => path === pathname));

  const accountActive = isUnder(pathname, accountPath);

  // Without padding: the map of the recorder, and the header of a trace, trip, bike or activity page
  const fullWidth =
    pathname === recordItem.path ||
    /^\/dashboard\/(traces|trips|account\/bikes|community\/(trace|trip))\/[^/]+$/.test(pathname);

  return (
    <div className="flex flex-grow flex-col max-md:pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:flex-row">
      <div className="hidden md:block w-64 shrink-0" />
      <nav
        aria-label="Navigation du tableau de bord"
        className="fixed bottom-0 left-0 z-100 flex w-full border-t border-line bg-background pb-[env(safe-area-inset-bottom)] md:top-[calc(4rem+env(safe-area-inset-top))] md:w-64 md:flex-col md:overflow-y-auto md:border-t-0 md:border-r md:pt-3 md:pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
      >
        {(nativeApp ? [recordItem, ...navItems] : navItems).map(({ key, Icon, label, path }) => {
          const active =
            key === 'rides'
              ? rideTabs.some((tab) => isUnder(pathname, tab.path))
              : isUnder(pathname, path);

          return (
            <Link
              aria-current={active ? 'page' : undefined}
              className={getNavItemClassName(active)}
              href={tracesPaths.includes(path) ? `${path}${periodQuery}` : path}
              key={key}
            >
              <Icon
                aria-hidden="true"
                className={`size-6 md:hidden ${key === recordItem.key ? 'text-accent' : ''}`}
                weight={active ? 'fill' : 'regular'}
              />
              <Icon aria-hidden="true" className="hidden size-4 md:block" />
              {/* The condensed font fits five labels on the smallest phones */}
              <span className="font-display text-[13px] leading-4 md:font-sans md:text-base md:leading-6">
                {label}
              </span>
              {key === 'community' && (
                <RequestsBadge
                  className="absolute top-1 left-[calc(50%+0.25rem)] md:static"
                  count={requestsCount}
                />
              )}
            </Link>
          );
        })}
        {/* No room for them on a phone: the header links to the account page, which has the sign-out */}
        <div className="mt-auto hidden md:block">
          <div className="mx-6 my-3 border-t border-line" />
          <Link
            aria-current={accountActive ? 'page' : undefined}
            className={getNavItemClassName(accountActive)}
            href={accountPath}
          >
            <UserIcon aria-hidden="true" className="size-4" />
            Mon compte
          </Link>
          <button
            className={`cursor-pointer ${getNavItemClassName(false)}`}
            onClick={signOut}
            type="button"
          >
            <SignOutIcon aria-hidden="true" className="size-4" />
            Se déconnecter
          </button>
        </div>
      </nav>
      <main
        className={`grow flex scroll-mt-16 flex-col min-w-0 outline-none ${fullWidth ? '' : 'p-6'}`}
        id="content"
        tabIndex={-1}
      >
        {/* As high and wide as the header of a trace or trip, which takes its place there */}
        {tabGroup && (
          <nav
            aria-label={tabGroup.label}
            className="-mx-6 -mt-6 mb-6 flex h-[65px] shrink-0 gap-6 border-b border-line bg-background px-6 max-md:sticky max-md:top-[calc(4rem+env(safe-area-inset-top))] max-md:z-100"
          >
            {tabGroup.tabs.map(({ label, path }) => (
              <Link
                aria-current={path === pathname ? 'page' : undefined}
                className={`-mb-px flex items-center gap-2 border-b-2 font-semibold -outline-offset-2 outline-accent focus-visible:outline-2 ${
                  path === pathname
                    ? 'border-accent text-accent'
                    : 'border-transparent text-muted hover:text-foreground'
                }`}
                href={tracesPaths.includes(path) ? `${path}${periodQuery}` : path}
                key={path}
              >
                {label}
                {path === '/dashboard/community/relations' && (
                  <RequestsBadge count={requestsCount} />
                )}
              </Link>
            ))}
          </nav>
        )}
        {tracesPaths.includes(pathname) ? <TracesContent>{children}</TracesContent> : children}
      </main>
    </div>
  );
}

function RequestsBadge({ className = '', count }: { className?: string; count: number }) {
  if (count === 0) return null;

  return (
    <span
      className={`flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-xs font-semibold text-on-accent ${className}`}
    >
      {count}
      <span className="sr-only">{count > 1 ? ' demandes reçues' : ' demande reçue'}</span>
    </span>
  );
}

function TracesContent({ children }: { children: React.ReactNode }) {
  const { signedInUser } = useContext(UserContext);
  const [importing, setImporting] = useState(false);
  // Once Geovelo was linked, the pages follow the sync themselves
  const withoutTraces = signedInUser?.geoveloId === null && !signedInUser.hasTraces;

  return (
    <>
      {withoutTraces ? <FirstTracesPrompt onImport={() => setImporting(true)} /> : children}
      {/* Outside the prompt, which goes away with the first trace: the results stay shown */}
      {importing && <ImportDialog onClose={() => setImporting(false)} />}
    </>
  );
}

function FirstTracesPrompt({ onImport }: { onImport: () => void }) {
  const nativeApp = useIsNativeApp();

  return (
    <div className="flex flex-col items-center gap-6 py-12">
      <div className="flex flex-col items-center gap-3">
        <PathIcon aria-hidden="true" className="size-12 text-muted" />
        <div className="flex flex-col items-center">
          <h1 className="text-center font-display text-2xl font-semibold">
            Ajoutez vos premiers trajets
          </h1>
          <p className="text-center text-muted">
            Liez Geovelo pour récupérer votre historique, ou importez des fichiers GPX.
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <Button href="/api/login?mode=link" Icon={LinkIcon} label="Lier mon compte Geovelo" />
        <Button
          Icon={UploadSimpleIcon}
          label="Importer des fichiers GPX"
          onClick={onImport}
          variant="outlined"
        />
        {nativeApp && (
          <Button
            href={recordItem.path}
            Icon={RecordIcon}
            label="Enregistrer un trajet"
            variant="outlined"
          />
        )}
      </div>
    </div>
  );
}

import type { Metadata } from 'next';

import { getPageTitle } from '../../../../utils/site';

// The page is a client component, which cannot have any metadata
export const metadata: Metadata = { title: { absolute: getPageTitle('Vélo') } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

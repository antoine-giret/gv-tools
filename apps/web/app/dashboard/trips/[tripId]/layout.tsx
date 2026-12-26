import type { Metadata } from 'next';

import { getPageTitle } from '../../../utils/site';

// The page is a client component, which cannot have any metadata. The title of the parent layout
// resets the template
export const metadata: Metadata = { title: { absolute: getPageTitle('Voyage') } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

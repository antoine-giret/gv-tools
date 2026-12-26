import type { Metadata } from 'next';

// The page is a client component, which cannot have any metadata
export const metadata: Metadata = { title: 'Enregistrer un trajet' };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

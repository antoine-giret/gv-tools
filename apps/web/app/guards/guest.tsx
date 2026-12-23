'use client';

import { redirect } from 'next/navigation';
import { useContext, useEffect } from 'react';

import { UserContext } from '../context';
import { getHomePath } from '../utils/native-app';

export default function GuestPage({ children }: { children: React.ReactNode }) {
  const { signedInUser } = useContext(UserContext);

  useEffect(() => {
    if (signedInUser) redirect(getHomePath());
  }, [signedInUser]);

  if (signedInUser) return <></>;

  return <>{children}</>;
}

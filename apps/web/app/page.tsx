'use client';

import { redirect } from 'next/navigation';
import { useContext, useEffect } from 'react';

import { UserContext } from './context';
import { getHomePath } from './utils/native-app';

export default function Home() {
  const { signedInUser } = useContext(UserContext);

  useEffect(() => {
    if (signedInUser !== undefined) redirect(signedInUser ? getHomePath() : '/login');
  }, [signedInUser]);

  return <div className="grow" />;
}

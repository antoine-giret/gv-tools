'use client';

import { TUser } from '@repo/models';
import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { ThemeProvider, useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

import { UserContext } from './context';
import { useUser } from './hooks/queries/use-user';
import { ApiError } from './utils/fetch-api';
import { isNativeApp } from './utils/native-app';

// The icons of the Android status bar follow the theme of the app, not the one of the phone
function NativeAppTheme() {
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    if (!resolvedTheme || !isNativeApp()) return;

    import('@capacitor/core')
      .then(({ SystemBars, SystemBarsStyle }) =>
        SystemBars.setStyle({
          style: resolvedTheme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light,
        }),
      )
      .catch((err) => console.error(err));
  }, [resolvedTheme]);

  return null;
}

function UserProvider({
  userId,
  children,
  setSignedInUser,
  signOut,
}: Readonly<{
  userId: number | null;
  children: React.ReactNode;
  setSignedInUser: (user: TUser | null) => void;
  signOut: () => void;
}>) {
  const { data: userData, isError, refetch } = useUser(userId);

  useEffect(() => {
    if (userData && userId) {
      const { id, username, profile_picture, created, email, first_trace_at } = userData;

      setSignedInUser({
        id,
        username,
        profilePicture: profile_picture,
        email,
        firstDate: new Date(
          Math.min(
            new Date(created).getTime(),
            first_trace_at ? new Date(first_trace_at).getTime() : Infinity,
          ),
        ),
        geoveloId: userData.geovelo_id ? Number(userData.geovelo_id) : null,
        geoveloLinked: userData.geovelo_linked,
        googleLinked: userData.google_linked,
        hasTraces: first_trace_at !== null,
        city: userData.city,
        isPublic: userData.is_public,
        publicId: userData.public_id,
        communityEmails: userData.community_emails,
      });
    } else if (userId === null) setSignedInUser(null);
  }, [userData, userId, setSignedInUser]);

  if (userId && isError && !userData)
    return (
      <main data-user-settled>
        <div className="flex flex-col items-center gap-3 p-6 text-center" role="alert">
          <p>
            Impossible de vérifier votre connexion. Vérifiez votre connexion internet et réessayez.
          </p>
          <div className="flex gap-3">
            <button
              className="cursor-pointer underline pointer-coarse:min-h-11"
              onClick={() => void refetch()}
            >
              Réessayer
            </button>
            <button className="cursor-pointer underline pointer-coarse:min-h-11" onClick={signOut}>
              Se déconnecter
            </button>
          </div>
        </div>
      </main>
    );

  return (
    <>
      {/* Hides the launch screen of the Android app */}
      {!userId || userData ? <span data-user-settled hidden /> : null}
      {children}
    </>
  );
}

export function Providers({
  sessionUserId,
  children,
}: Readonly<{
  children: React.ReactNode;
  sessionUserId: string | undefined;
}>) {
  const [signedInUser, setSignedInUser] = useState<TUser | null | undefined>();
  const [sessionExpired, setSessionExpired] = useState(false);
  const [userId, setUserId] = useState(() => {
    const parsedUserId = Number(sessionUserId);

    return parsedUserId && Number.isInteger(parsedUserId) ? parsedUserId : null;
  });

  useEffect(() => {
    // Credentials used to be kept in the local storage: remove what previous versions left
    try {
      localStorage.removeItem('user_id');
      localStorage.removeItem('authorization_token');
    } catch (err) {
      console.error(err);
    }
  }, []);

  function clearSession(expired: boolean) {
    // The session cookies are httpOnly: only the server can clear them
    fetch('/api/logout', { method: 'POST' }).catch((err) => console.error(err));

    setUserId(null);
    setSignedInUser(null);
    setSessionExpired(expired);
  }

  const [queryClient] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({
          onError: (error) => {
            if (error instanceof ApiError && error.status === 401) clearSession(true);
          },
        }),
        defaultOptions: {
          queries: {
            retry: (failureCount, error) =>
              !(error instanceof ApiError && error.status === 401) && failureCount < 3,
          },
        },
      }),
  );

  function signOut() {
    clearSession(false);
    queryClient.clear();
  }

  return (
    <ThemeProvider attribute="class">
      <NativeAppTheme />
      <UserContext.Provider value={{ signedInUser, sessionExpired, signOut: () => signOut() }}>
        <QueryClientProvider client={queryClient}>
          <ReactQueryDevtools initialIsOpen={false} />
          <UserProvider setSignedInUser={setSignedInUser} signOut={() => signOut()} userId={userId}>
            {children}
          </UserProvider>
        </QueryClientProvider>
      </UserContext.Provider>
    </ThemeProvider>
  );
}

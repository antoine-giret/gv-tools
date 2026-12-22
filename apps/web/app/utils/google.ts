// Google sign-in is hidden in the app unless both are set
export const isGoogleEnabled = () =>
  !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET;

export const googleRedirectUri = () =>
  `${process.env.NEXT_PUBLIC_FRONTEND_URL}/api/login/google/callback`;

// The state of a sign-in started by the Android app, followed by its challenge
export const APP_STATE_PREFIX = 'app.';

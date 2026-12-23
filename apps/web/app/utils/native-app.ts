// Appended to the user agent by the Android app: appendUserAgent in apps/mobile/capacitor.config.ts
const APP_USER_AGENT = 'MonActiviteVeloApp';

export const isNativeApp = (userAgent = navigator.userAgent) => userAgent.includes(APP_USER_AGENT);

// The app opens on the recorder, which the site does not have
export const getHomePath = (userAgent?: string) =>
  isNativeApp(userAgent) ? '/dashboard/record' : '/dashboard/stats';

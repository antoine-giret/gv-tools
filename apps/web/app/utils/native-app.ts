// Appended to the user agent by the Android app: appendUserAgent in apps/mobile/capacitor.config.ts
const APP_USER_AGENT = 'MonActiviteVeloApp';

export const isNativeApp = (userAgent = navigator.userAgent) => userAgent.includes(APP_USER_AGENT);

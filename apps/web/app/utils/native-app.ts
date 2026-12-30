// Appended to the user agent by the Android app: appendUserAgent in apps/mobile/capacitor.config.ts
const APP_USER_AGENT = 'MonActiviteVeloApp';

export const isNativeApp = (userAgent = navigator.userAgent) => userAgent.includes(APP_USER_AGENT);

// The app opens on the recorder, which the site does not have
export const getHomePath = (userAgent?: string) =>
  isNativeApp(userAgent) ? '/dashboard/record' : '/dashboard/stats';

// The web view of the Android app has no navigator.share and ignores downloads
export async function shareFromApp(blob: Blob, filename: string) {
  const [{ Directory, Filesystem }, { Share }] = await Promise.all([
    import('@capacitor/filesystem'),
    import('@capacitor/share'),
  ]);
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  const { uri } = await Filesystem.writeFile({
    path: filename,
    data: dataUrl,
    directory: Directory.Cache,
  });
  // Also rejects when the user closes the share sheet
  await Share.share({ files: [uri] }).catch((err) => console.warn(err));
}

export async function shareLinkFromApp(data: { text: string; title: string; url: string }) {
  const { Share } = await import('@capacitor/share');
  // Also rejects when the user closes the share sheet
  await Share.share(data).catch((err) => console.warn(err));
}

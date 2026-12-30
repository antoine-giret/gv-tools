import { isNativeApp, shareLinkFromApp } from './native-app';

export function isMobileDevice(): boolean {
  if (typeof window === 'undefined') return false;
  const uaDataMobile = (navigator as Navigator & { userAgentData?: { mobile?: boolean } })
    .userAgentData?.mobile;
  if (typeof uaDataMobile === 'boolean') return uaDataMobile;
  return window.matchMedia?.('(pointer: coarse)').matches ?? false;
}

/**
 * Opens the native share sheet on mobile devices, else copies the link alone.
 * Rejects when the link could not be copied either.
 */
export async function shareLink(data: {
  text: string;
  title: string;
  url: string;
}): Promise<'copied' | 'shared'> {
  if (isNativeApp()) {
    await shareLinkFromApp(data);
    return 'shared';
  }

  if (isMobileDevice() && typeof navigator.share === 'function') {
    try {
      await navigator.share(data);
      return 'shared';
    } catch (err) {
      // the user closed the share sheet: nothing more to do
      if (err instanceof DOMException && err.name === 'AbortError') return 'shared';
      console.warn(err);
    }
  }

  await navigator.clipboard.writeText(data.url);
  return 'copied';
}

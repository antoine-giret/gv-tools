import { ShareNetworkIcon } from '@phosphor-icons/react/ssr';

import { Button } from '../../../components';

import { TPendingShare } from './export';

/**
 * Asks for a new tap when the browser refused to open the share sheet
 * because the image took too long to render (e.g. Firefox mobile).
 */
export function SharePrompt({ share, dismiss }: TPendingShare) {
  return (
    <div
      aria-label="Image prête"
      className="fixed inset-x-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-[calc(1rem+env(safe-area-inset-bottom))] z-50 flex items-center justify-between gap-3 p-4 rounded-md border border-black/20 dark:border-white/20 bg-background shadow-lg"
      role="dialog"
    >
      <p>Votre image est prête.</p>
      <div className="flex gap-2">
        <Button label="Annuler" onClick={dismiss} variant="text" />
        <Button Icon={ShareNetworkIcon} label="Partager" onClick={share} />
      </div>
    </div>
  );
}

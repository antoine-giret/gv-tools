import { PublicContent } from './public-content';

export default function PublicNotFound() {
  return (
    <PublicContent>
      <div className="flex flex-col items-center gap-1 py-12 text-center">
        <h1 className="font-display text-2xl font-semibold">Page introuvable</h1>
        <p className="text-muted">Elle n&apos;existe pas, ou n&apos;est pas publique.</p>
      </div>
    </PublicContent>
  );
}

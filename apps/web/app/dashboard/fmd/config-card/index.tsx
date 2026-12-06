import { TCommuteToWork } from '@repo/models';

import { CommutesToWork } from './commutes-to-work';

export function ConfigCard({ commutesToWork }: { commutesToWork: TCommuteToWork[] | undefined }) {
  return (
    <section aria-labelledby="config-card-title" className="flex flex-col gap-4" id="config-card">
      <h2 className="font-display text-2xl font-semibold" id="config-card-title">
        Mes trajets
      </h2>
      <CommutesToWork commutesToWork={commutesToWork} />
    </section>
  );
}

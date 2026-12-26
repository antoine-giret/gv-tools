import { PlusIcon } from '@phosphor-icons/react/ssr';
import { TCommuteToWork } from '@repo/models';
import { useState } from 'react';

import { Button } from '../../../components';

import { CommuteDialog } from './commute-dialog';
import { CommutesToWork } from './commutes-to-work';

export function ConfigCard({ commutesToWork }: { commutesToWork: TCommuteToWork[] | undefined }) {
  const [adding, setAdding] = useState(false);

  return (
    <section aria-labelledby="config-card-title" className="flex flex-col gap-4" id="config-card">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-2xl font-semibold" id="config-card-title">
          Mes trajets domicile-travail
        </h2>
        <Button
          aria-label="Ajouter un trajet"
          disabled={!commutesToWork}
          Icon={PlusIcon}
          label="Ajouter"
          onClick={() => setAdding(true)}
          variant="outlined"
        />
      </div>
      <CommutesToWork commutesToWork={commutesToWork} />
      {adding && commutesToWork && (
        <CommuteDialog
          commute={undefined}
          commutesToWork={commutesToWork}
          onClose={() => setAdding(false)}
        />
      )}
    </section>
  );
}

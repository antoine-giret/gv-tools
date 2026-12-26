import { useContext, useState } from 'react';

import { Select } from '../../components';
import { UserContext } from '../../context';
import { useBikes } from '../../hooks/queries/use-bikes';
import { getBikeLabel } from '../../utils/bikes';

// The default bike until the user picks another one, or none
export function useEditedBikeId() {
  const { signedInUser } = useContext(UserContext);
  const { data: bikes } = useBikes(signedInUser);
  const [bikeId, setBikeId] = useState<number | null>();
  const defaultBikeId = bikes?.find(({ isDefault }) => isDefault)?.id ?? null;

  return [bikeId === undefined ? defaultBikeId : bikeId, setBikeId] as const;
}

// Hidden until the user has a bike
export function BikeSelect({
  disabled,
  id,
  onChange,
  value,
}: {
  disabled?: boolean;
  id: string;
  onChange: (bikeId: number | null) => void;
  value: number | null;
}) {
  const { signedInUser } = useContext(UserContext);
  const { data: bikes } = useBikes(signedInUser);
  if (!bikes?.length) return null;

  return (
    <Select
      disabled={disabled}
      id={id}
      label="Vélo"
      onChange={(bikeId) => onChange(bikeId ? Number(bikeId) : null)}
      options={[
        { value: '', label: 'Aucun' },
        ...bikes.map((bike) => ({ value: `${bike.id}`, label: getBikeLabel(bike) })),
      ]}
      value={`${value ?? ''}`}
    />
  );
}

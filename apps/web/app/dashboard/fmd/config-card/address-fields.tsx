import { TCommuteToWork, TPeriod, TPoint } from '@repo/models';
import { useContext, useEffect, useRef, useState } from 'react';

import { Button, Input, Select, Skeleton } from '../../../components';
import { UserContext } from '../../../context';
import { useAddressSearch } from '../../../hooks/queries/use-commutes-to-work';
import { useTracesList } from '../../../hooks/queries/use-traces-list';
import { TITLE_MAX_LENGTH } from '../../../utils/commutes';

import { AddressMap, TLngLat } from './address-map';

export type TAddressValue = { id: number | null; title: string; point: TLngLat | null };

export const toAddressValue = (address: TPoint | undefined): TAddressValue =>
  address
    ? {
        id: address.properties.id,
        title: address.properties.title ?? '',
        point: address.geometry.coordinates.slice(0, 2) as TLngLat,
      }
    : { id: null, title: '', point: null };

const allTraces: TPeriod = {
  type: 'allTime',
  startDate: new Date('2000-01-01T12:00:00'),
  endDate: new Date('2100-01-01T12:00:00'),
};

export function AddressFields({
  commutesToWork,
  editedId,
  legend,
  type,
  value,
  onChange,
}: {
  commutesToWork: TCommuteToWork[];
  editedId: number | undefined;
  legend: string;
  onChange: (value: TAddressValue) => void;
  type: 'home' | 'work';
  value: TAddressValue;
}) {
  const [moving, setMoving] = useState(false);
  const addresses = new Map(
    commutesToWork.map((commute) => [commute[type].properties.id, commute[type]]),
  );
  const saved = value.id === null ? undefined : addresses.get(value.id);
  const savedValue = saved && toAddressValue(saved);
  const moved = !!savedValue && `${savedValue.point}` !== `${value.point}`;
  const renamed = !!savedValue && !moved && savedValue.title !== value.title;
  const others = commutesToWork.flatMap((commute, index) =>
    commute.id !== editedId && saved && commute[type].properties.id === value.id
      ? [`Trajet domicile-travail ${index + 1}`]
      : [],
  );

  return (
    <fieldset className="flex flex-col gap-3 border-t border-line pt-3">
      <legend className="float-left font-semibold">{legend}</legend>
      {addresses.size > 0 && (
        <Select
          id={`commute-${type}-address`}
          label="Adresse"
          onChange={(id) => {
            setMoving(false);
            onChange(toAddressValue(addresses.get(Number(id))));
          }}
          options={[
            ...Array.from(addresses, ([id, { properties }]) => ({
              value: `${id}`,
              label: properties.title || 'Adresse sans nom',
            })),
            { value: '', label: 'Nouvelle adresse' },
          ]}
          value={`${value.id ?? ''}`}
        />
      )}
      <Input
        required
        id={`commute-${type}-title`}
        label="Nom"
        maxLength={TITLE_MAX_LENGTH}
        onChange={(title) => onChange({ ...value, title })}
        placeholder={type === 'home' ? 'Maison' : 'Bureau'}
        value={value.title}
      />
      {moving || !saved ? (
        <AddressPicker legend={legend} onChange={onChange} type={type} value={value} />
      ) : (
        <div className="self-start">
          <Button label="Déplacer l'adresse" onClick={() => setMoving(true)} variant="outlined" />
        </div>
      )}
      {others.length > 0 && (moved || renamed) && (
        <p className="text-sm text-muted">
          {moved
            ? `Toujours à l'ancienne adresse : ${others.join(', ')}. À modifier séparément si besoin.`
            : `Le nom change aussi pour : ${others.join(', ')}.`}
        </p>
      )}
    </fieldset>
  );
}

const SEARCH_INTERVAL_MS = 2000;

function AddressPicker({
  legend,
  type,
  value,
  onChange,
}: {
  legend: string;
  onChange: (value: TAddressValue) => void;
  type: 'home' | 'work';
  value: TAddressValue;
}) {
  const { signedInUser } = useContext(UserContext);
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const lastSearchAt = useRef(0);
  const { data: results, isError, isFetching } = useAddressSearch(signedInUser, search);
  // Without a point, the map opens where the last trace ended
  const { data: traces, isPending } = useTracesList({
    user: value.point ? null : signedInUser,
    period: allTraces,
    title: '',
    type: null,
    bike: null,
    distance: null,
    page: 1,
  });
  const query = text.trim();

  // While typing, one request every 2 s at most, and one with the final text
  useEffect(() => {
    if (query.length < 3) return;
    const timeout = setTimeout(
      () => {
        lastSearchAt.current = Date.now();
        setSearch(query);
      },
      Math.max(0, lastSearchAt.current + SEARCH_INTERVAL_MS - Date.now()),
    );

    return () => clearTimeout(timeout);
  }, [query]);

  const showResults = query.length >= 3 && !!search;

  return (
    <div
      className="flex flex-col gap-3"
      onKeyDown={(event) => {
        // Enter in the search must not save the form, but still picks a result
        if (event.key === 'Enter' && event.target instanceof HTMLInputElement)
          event.preventDefault();
      }}
    >
      <Input
        id={`commute-${type}-search`}
        label="Rechercher une adresse en France"
        maxLength={200}
        onChange={setText}
        placeholder="12 rue de la Paix, Paris"
        value={text}
      />
      <div aria-live="polite" className="flex flex-col text-sm">
        {showResults &&
          (isError ? (
            <p className="text-red-700 dark:text-red-300">
              La recherche ne répond pas. Vous pouvez placer le point sur la carte.
            </p>
          ) : results && results.length > 0 ? (
            <ul className="flex flex-col rounded-md border border-line">
              {results.map(({ label, point }) => (
                <li key={`${label}-${point}`}>
                  <button
                    className="w-full cursor-pointer px-3 py-2 pointer-coarse:min-h-11 text-left outline-accent hover:bg-subtle focus-visible:outline-2"
                    onClick={() => {
                      onChange({ ...value, title: value.title || label, point });
                      setText('');
                    }}
                    type="button"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">{isFetching ? 'Recherche…' : 'Aucune adresse trouvée.'}</p>
          ))}
      </div>
      {!value.point && isPending ? (
        <Skeleton height="h-56" variant="rounded" width="w-full" />
      ) : (
        <AddressMap
          fallback={traces?.results[0]?.geometry?.coordinates.at(-1)?.slice(0, 2) as TLngLat}
          label={`Carte : ${legend}`}
          onChange={(point) => onChange({ ...value, point })}
          point={value.point}
        />
      )}
      <p className="text-sm text-muted">
        {value.point
          ? 'Cliquez sur la carte ou faites glisser le repère pour ajuster le point.'
          : 'Cliquez sur la carte pour placer le point.'}
      </p>
    </div>
  );
}

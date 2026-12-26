import { BicycleIcon, FileArrowUpIcon } from '@phosphor-icons/react/ssr';
import Image from 'next/image';
import { useContext } from 'react';

import { UserContext } from '../../context';
import { useBikes } from '../../hooks/queries/use-bikes';
import { TTraceItem } from '../../hooks/queries/use-traces-list';
import { getBikeLabel } from '../../utils/bikes';

import { traceTypesLabels } from './format';

const className =
  'flex items-center gap-1 rounded-sm bg-subtle px-2 py-0.5 text-xs font-medium whitespace-nowrap';

// The type, the bike, and where the trace comes from unless it was recorded in the app
export function TraceTags({ trace: { bikeId, source, type } }: { trace: TTraceItem }) {
  const { signedInUser } = useContext(UserContext);
  const { data: bikes } = useBikes(signedInUser);
  const bike = bikes?.find(({ id }) => id === bikeId);

  return (
    <span className="flex flex-wrap gap-1.5">
      <span className={className}>{traceTypesLabels[type ?? 'other']}</span>
      {bike && (
        <span className={`${className} max-w-full`}>
          <BicycleIcon aria-hidden="true" className="shrink-0" size={14} />
          <span className="truncate">{getBikeLabel(bike)}</span>
        </span>
      )}
      {/* 'geovelo:<id>' for the traces kept from a previous Geovelo account */}
      {source.startsWith('geovelo') ? (
        <span className={className}>
          <Image alt="" height={14} src="/geovelo.svg" width={14} />
          Geovelo
        </span>
      ) : source === 'gpx' ? (
        <span className={className}>
          <FileArrowUpIcon aria-hidden="true" size={14} />
          Import GPX
        </span>
      ) : null}
    </span>
  );
}

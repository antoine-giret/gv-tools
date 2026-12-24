import { FileArrowUpIcon } from '@phosphor-icons/react/ssr';
import Image from 'next/image';

import { TTraceItem } from '../../hooks/queries/use-traces-list';

import { traceTypesLabels } from './format';

const className =
  'flex items-center gap-1 rounded-sm bg-subtle px-2 py-0.5 text-xs font-medium whitespace-nowrap';

// The type, and where the trace comes from unless it was recorded in the app
export function TraceTags({ trace: { source, type } }: { trace: TTraceItem }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      <span className={className}>{traceTypesLabels[type ?? 'other']}</span>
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

import type { Icon as TIcon } from '@phosphor-icons/react';
import { ReactNode, Ref } from 'react';

// Story format (1080×1920), always dark like a wrapped: the period on top, the content, then the brand.
// brand: the logo colors with a few shapes, for the summary.
export function ExportLayout({
  ref,
  period,
  brand,
  children,
}: {
  brand?: boolean;
  children: ReactNode;
  period: string;
  ref: Ref<HTMLDivElement>;
}) {
  return (
    <div
      className={`${brand ? 'brand' : 'dark'} absolute top-[100%] left-0 flex h-[1920px] w-[1080px] flex-col overflow-hidden bg-background px-[88px] pt-[120px] pb-[88px] font-sans text-foreground`}
      ref={ref}
    >
      {brand && (
        <div aria-hidden="true">
          <div className="absolute -top-[260px] -right-[300px] size-[760px] rounded-full bg-accent opacity-15" />
          <div className="absolute top-[120px] -right-[120px] size-[420px] rounded-full border-[6px] border-accent opacity-35" />
          <div className="absolute bottom-[260px] -left-[180px] size-[360px] rounded-full bg-foreground opacity-10" />
        </div>
      )}
      <p className="relative font-display text-[48px] font-semibold uppercase leading-none tracking-wide text-accent">
        {period}
      </p>
      <div className="relative flex min-h-0 grow flex-col pt-[48px] pb-[72px]">{children}</div>
      <div className="relative flex items-center justify-between border-t-2 border-line pt-[40px]">
        <div className="flex items-center gap-[20px]">
          {/* a plain img: html2canvas does not wait for next/image */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="" height={72} src="/logo.png" width={72} />
          <span className="font-display text-[44px] font-semibold">Mon activité vélo</span>
        </div>
        <span className="text-[28px] text-muted">Données issues de Geovelo</span>
      </div>
    </div>
  );
}

// The headline figure: as big as the width allows, the unit a bit smaller.
export function ExportHero({ value, unit }: { unit: string; value: string }) {
  const size =
    value.length <= 4 ? 'text-[300px]' : value.length <= 6 ? 'text-[250px]' : 'text-[200px]';

  return (
    <p className={`font-display font-extrabold leading-[0.85] tracking-tight ${size}`}>
      {value}
      <span className="ml-[24px] text-[120px]">{unit}</span>
    </p>
  );
}

// A green line under the subtitle: a gain over the previous period or a record.
export function ExportHighlight({ Icon, children }: { children: ReactNode; Icon: TIcon }) {
  return (
    <p className="mt-[16px] flex items-center gap-[16px] text-[44px] leading-tight text-accent">
      <Icon className="size-[48px] shrink-0" />
      <span>{children}</span>
    </p>
  );
}

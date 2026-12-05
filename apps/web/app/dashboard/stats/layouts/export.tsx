import { Ref } from 'react';

export function ExportLayout({
  ref,
  title,
  subtitle,
  children,
}: {
  children: React.ReactNode;
  ref: Ref<HTMLDivElement>;
  subtitle: string;
  title: string;
}) {
  return (
    <div
      className="absolute top-[100%] flex flex-col items-center justify-between gap-[100px] h-[1920px] w-[1080px] px-[100px] py-[250px] dark bg-background text-foreground"
      ref={ref}
    >
      <div className="flex flex-col gap-[25px] items-center">
        <span className="font-display text-6xl font-extrabold text-center">{title}</span>
        <span className="text-4xl font-normal text-center capitalize">{subtitle}</span>
      </div>
      {children}
      <span className="text-xl text-muted">Données issues de Geovelo</span>
    </div>
  );
}

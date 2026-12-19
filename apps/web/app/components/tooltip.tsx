import { CSSProperties } from 'react';

export function Tooltip({
  focusable,
  style,
  position,
  label,
  children,
}: {
  children: React.ReactNode;
  // For a child that cannot take the focus itself: lets a tap (mobile) or the keyboard open it
  focusable?: boolean;
  label: React.ReactNode;
  position: 'bottom' | 'bottom-left';
  style?: CSSProperties;
}) {
  if (label === '') return <div style={style}>{children}</div>;

  const positionClassNames = [];
  if (position === 'bottom' || position === 'bottom-left') {
    positionClassNames.push(
      "top-[100%] mt-[10px] -ml-15 after:content-[''] after:absolute after:bottom-[100%] after:border-5 after:border-transparent after:border-b-foreground",
    );
    if (position === 'bottom')
      positionClassNames.push('left-[50%] -ml-15 after:left-[50%] after:-ml-[5px]');
    if (position === 'bottom-left')
      positionClassNames.push('right-0 after:right-[14px] after:-ml-[5px]');
  }

  return (
    <div
      className="group relative inline-block cursor-pointer outline-offset-2 outline-accent focus-visible:outline-2"
      style={style}
      tabIndex={focusable ? 0 : undefined}
    >
      {children}
      <div
        className={`absolute w-30 invisible group-hover:visible group-focus-within:visible bg-foreground px-2 py-1 rounded-md z-1 text-xs text-center text-background ${positionClassNames.join(' ')}`}
      >
        {label}
      </div>
    </div>
  );
}

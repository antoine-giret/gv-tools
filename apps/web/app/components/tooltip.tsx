import { CSSProperties, SyntheticEvent } from 'react';

const HALF_WIDTH = 60;
const SCREEN_MARGIN = 8;

// Near an edge of the screen, the bubble moves inside and its arrow stays on the child
function keepOnScreen({ currentTarget }: SyntheticEvent<HTMLElement>) {
  const { left, width } = currentTarget.getBoundingClientRect();
  const center = left + width / 2;
  const min = SCREEN_MARGIN + HALF_WIDTH;
  const max = document.documentElement.clientWidth - min;

  currentTarget.style.setProperty(
    '--tooltip-shift',
    `${Math.max(min, Math.min(center, max)) - center}px`,
  );
}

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
      positionClassNames.push(
        'left-[50%] -ml-15 translate-x-[var(--tooltip-shift,0px)] after:left-[50%] after:-ml-[5px] after:translate-x-[calc(-1*var(--tooltip-shift,0px))]',
      );
    if (position === 'bottom-left') positionClassNames.push('-right-2 after:right-[11px]');
  }

  return (
    <div
      className="group relative inline-block cursor-pointer outline-offset-2 outline-accent focus-visible:outline-2"
      onFocus={position === 'bottom' ? keepOnScreen : undefined}
      onPointerEnter={position === 'bottom' ? keepOnScreen : undefined}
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

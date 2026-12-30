import type { Icon as TIcon } from '@phosphor-icons/react';
import Link from 'next/link';

export function IconButton({
  disabled,
  Icon,
  label,
  ...props
}: {
  disabled?: boolean;
  Icon: TIcon;
  label: string;
} & ({ href: string } | { onClick: () => void })) {
  const className = `rounded-full flex items-center justify-center size-control ${disabled ? 'pointer-events-none' : 'hover:bg-subtle focus:bg-subtle'} focus-visible:outline-2 outline-offset-2 outline-accent cursor-pointer`;
  const iconClassName = `size-4 ${disabled ? 'text-muted opacity-50' : 'text-foreground'}`;
  const ariaProps = { 'aria-label': label };

  if ('href' in props) {
    return (
      <Link className={className} {...props} {...ariaProps}>
        <Icon className={iconClassName} />
      </Link>
    );
  }

  return (
    <button className={className} disabled={disabled} type="button" {...props} {...ariaProps}>
      <Icon className={iconClassName} />
    </button>
  );
}

import { ChevronLeftIcon } from '@heroicons/react/24/solid';

export function IconButton({
  disabled,
  Icon,
  label,
  ...props
}: {
  disabled?: boolean;
  Icon: typeof ChevronLeftIcon;
  label: string;
} & ({ href: string } | { onClick: () => void })) {
  const className = `rounded-full flex items-center justify-center h-9 w-9 ${disabled ? 'pointer-events-none' : 'hover:bg-subtle focus:bg-subtle'} focus-visible:outline-2 outline-offset-2 outline-accent cursor-pointer`;
  const iconClassName = `size-4 ${disabled ? 'text-muted opacity-50' : 'text-foreground'}`;
  const ariaProps = { 'aria-label': label };

  if ('href' in props) {
    return (
      <a className={className} {...props} {...ariaProps}>
        <Icon className={iconClassName} />
      </a>
    );
  }

  return (
    <button className={className} disabled={disabled} {...props} {...ariaProps}>
      <Icon className={iconClassName} />
    </button>
  );
}

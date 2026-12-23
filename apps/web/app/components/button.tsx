import type { Icon as TIcon } from '@phosphor-icons/react';

const sizeClassNames = { sm: 'h-9 px-3', md: 'h-9 px-6', lg: 'h-14 w-full px-3 text-lg' };

export function Button({
  disabled,
  Icon,
  label,
  size = 'md',
  variant: _variant,
  ...props
}: {
  disabled?: boolean;
  Icon?: TIcon;
  label: string;
  // sm: several on a line on a phone. lg: easy to tap while riding
  size?: 'sm' | 'md' | 'lg';
  variant?: 'text' | 'outlined' | 'contained';
} & ({ href: string } | { onClick: () => void } | { type: 'submit' })) {
  const variant = _variant || 'contained';
  const textClassName = `${disabled ? 'text-muted' : variant === 'contained' ? 'text-on-accent' : 'text-accent'} font-semibold`;
  const bgClassName =
    variant === 'contained'
      ? disabled
        ? 'bg-subtle'
        : 'hover:bg-white/5 focus:bg-white/10'
      : disabled
        ? ''
        : 'hover:bg-subtle focus:bg-subtle';
  const borderClassName =
    variant === 'outlined' ? `border-1 ${disabled ? 'border-line' : 'border-accent'}` : '';
  const className = `rounded-md focus-visible:outline-2 outline-offset-2 outline-accent flex items-center justify-center gap-3 ${sizeClassNames[size]} ${disabled ? 'pointer-events-none' : 'cursor-pointer'} ${bgClassName} ${borderClassName} ${textClassName}`;
  const iconClassName = `size-4 ${textClassName}`;
  const rippleClassName = disabled
    ? ''
    : `rounded-md ${variant === 'contained' ? 'bg-accent' : ''}`;

  if ('href' in props) {
    const { href } = props;

    return (
      <div className={rippleClassName}>
        <a className={className} href={href}>
          {Icon && <Icon className={iconClassName} />}
          {label}
        </a>
      </div>
    );
  }

  return (
    <div className={rippleClassName}>
      {/* Not a submit button inside a form unless asked */}
      <button className={className} disabled={disabled} type="button" {...props}>
        {Icon && <Icon className={iconClassName} />}
        {label}
      </button>
    </div>
  );
}

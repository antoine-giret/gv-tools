import type { Ref } from 'react';

export function Input({
  id,
  autoComplete,
  autoFocus,
  disabled,
  inputMode,
  required,
  type,
  label,
  max,
  maxLength,
  min,
  placeholder,
  ref,
  value,
  onChange,
}: {
  // Not filled in by the browser and the password managers unless set
  autoComplete?: 'email' | 'nickname' | 'one-time-code';
  autoFocus?: boolean;
  disabled?: boolean;
  id: string;
  inputMode?: 'numeric';
  label: string;
  max?: string;
  maxLength?: number;
  min?: string;
  onChange: (value: string) => void;
  placeholder: string;
  ref?: Ref<HTMLInputElement>;
  required?: boolean;
  type?: 'number' | 'date' | 'email';
  value: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="block text-sm font-medium" htmlFor={id}>
        {label}
      </label>
      <input
        autoComplete={autoComplete ?? 'nope'}
        autoFocus={autoFocus}
        className="block w-full rounded-md px-3 h-control bg-subtle focus:outline-2 outline-accent outline-offset-2 text-sm placeholder:text-muted"
        data-form-type={autoComplete ? undefined : 'other'}
        data-lpignore={autoComplete ? undefined : 'true'}
        disabled={disabled}
        id={id}
        inputMode={inputMode}
        max={max}
        maxLength={maxLength}
        min={min}
        onChange={({ currentTarget: { value } }) => onChange(value)}
        placeholder={placeholder}
        ref={ref}
        required={required}
        // Accepts decimal amounts such as 0.25
        step={type === 'number' ? 'any' : undefined}
        type={type || 'text'}
        value={value}
      />
    </div>
  );
}

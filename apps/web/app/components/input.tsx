export function Input({
  id,
  disabled,
  required,
  type,
  label,
  max,
  maxLength,
  min,
  placeholder,
  value,
  onChange,
}: {
  disabled?: boolean;
  id: string;
  label: string;
  max?: string;
  maxLength?: number;
  min?: string;
  onChange: (value: string) => void;
  placeholder: string;
  required?: boolean;
  type?: 'number' | 'date';
  value: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="block text-sm font-medium" htmlFor={id}>
        {label}
      </label>
      <input
        autoComplete="nope"
        className="block w-full rounded-md px-3 h-control bg-subtle focus:outline-2 outline-accent outline-offset-2 text-sm placeholder:text-muted"
        data-form-type="other"
        data-lpignore="true"
        disabled={disabled}
        id={id}
        max={max}
        maxLength={maxLength}
        min={min}
        onChange={({ currentTarget: { value } }) => onChange(value)}
        placeholder={placeholder}
        required={required}
        // Accepts decimal amounts such as 0.25
        step={type === 'number' ? 'any' : undefined}
        type={type || 'text'}
        value={value}
      />
    </div>
  );
}

export function Select<T extends string | number>({
  id,
  disabled,
  label,
  labelHidden,
  value,
  options,
  onChange,
}: {
  disabled?: boolean;
  id: string;
  label: string;
  // Still read by the screen readers
  labelHidden?: boolean;
  onChange: (value: T) => void;
  options: Array<{ label: string; value: T }>;
  value: T;
}) {
  return (
    <div className="w-full flex flex-col gap-1.5">
      <label className={labelHidden ? 'sr-only' : 'block text-sm font-medium'} htmlFor={id}>
        {label}
      </label>
      <select
        className="block w-full rounded-md px-3 h-control bg-subtle focus:outline-2 outline-accent outline-offset-2 text-sm"
        disabled={disabled}
        id={id}
        onChange={({ currentTarget: { value } }) => {
          onChange((typeof value === 'string' ? value : parseInt(value)) as T);
        }}
        value={value}
      >
        {options.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </div>
  );
}

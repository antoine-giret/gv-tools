export function Textarea({
  id,
  label,
  maxLength,
  onChange,
  rows = 4,
  value,
}: {
  id: string;
  label: string;
  maxLength?: number;
  onChange: (value: string) => void;
  rows?: number;
  value: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="block text-sm font-medium" htmlFor={id}>
        {label}
      </label>
      <textarea
        className="block w-full rounded-md px-3 py-2 bg-subtle focus:outline-2 outline-accent outline-offset-2 text-sm"
        id={id}
        maxLength={maxLength}
        onChange={({ currentTarget: { value } }) => onChange(value)}
        rows={rows}
        value={value}
      />
    </div>
  );
}

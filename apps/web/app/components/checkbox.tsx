export function Checkbox({
  checked,
  help,
  id,
  label,
  onChange,
}: {
  checked: boolean;
  help: string;
  id: string;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="flex items-center gap-2 text-sm font-medium pointer-coarse:min-h-11">
        <input
          aria-describedby={`${id}-help`}
          checked={checked}
          className="size-4 accent-accent"
          id={id}
          onChange={({ currentTarget }) => onChange(currentTarget.checked)}
          type="checkbox"
        />
        {label}
      </label>
      <p className="text-sm text-muted" id={`${id}-help`}>
        {help}
      </p>
    </div>
  );
}

export function ImagePicker({
  disabled,
  label,
  multiple,
  onPick,
}: {
  disabled?: boolean;
  label: string;
  multiple?: boolean;
  onPick: (files: File[]) => void;
}) {
  return (
    <label
      className={`rounded-md px-6 h-control flex items-center font-semibold border-1 focus-within:outline-2 outline-offset-2 outline-accent ${disabled ? 'pointer-events-none text-muted border-line' : 'cursor-pointer text-accent border-accent hover:bg-subtle'}`}
    >
      {label}
      <input
        accept="image/*"
        className="sr-only"
        disabled={disabled}
        multiple={multiple}
        onChange={({ currentTarget }) => {
          onPick([...(currentTarget.files ?? [])]);
          // Picking the same file again still triggers a change
          currentTarget.value = '';
        }}
        type="file"
      />
    </label>
  );
}

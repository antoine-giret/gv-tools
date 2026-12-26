export function ImagePicker({
  label,
  onPick,
}: {
  label: string;
  onPick: (file: File | undefined) => void;
}) {
  return (
    <label className="cursor-pointer rounded-md px-6 h-control flex items-center font-semibold text-accent border-1 border-accent hover:bg-subtle focus-within:outline-2 outline-offset-2 outline-accent">
      {label}
      <input
        accept="image/*"
        className="sr-only"
        onChange={({ currentTarget }) => {
          onPick(currentTarget.files?.[0]);
          // Picking the same file again still triggers a change
          currentTarget.value = '';
        }}
        type="file"
      />
    </label>
  );
}

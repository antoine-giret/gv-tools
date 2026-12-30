// Centered, unlike the header of the page, which takes the full width
export function PublicContent({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-6">{children}</div>;
}

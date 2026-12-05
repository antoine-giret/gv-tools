export function Card({
  id,
  children,
}: Readonly<{
  children: React.ReactNode;
  id?: string;
}>) {
  return (
    <div className="border border-line bg-surface rounded-md" id={id}>
      {children}
    </div>
  );
}

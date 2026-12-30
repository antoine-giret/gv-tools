export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <main
      className="mx-auto flex w-full max-w-6xl grow scroll-mt-16 flex-col gap-6 p-6 outline-none"
      id="content"
      tabIndex={-1}
    >
      {children}
    </main>
  );
}

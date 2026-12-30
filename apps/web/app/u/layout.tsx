export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <main
      className="flex w-full grow scroll-mt-16 flex-col outline-none"
      id="content"
      tabIndex={-1}
    >
      {children}
    </main>
  );
}

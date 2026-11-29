/** Standard-Seitenrahmen: zentrierter Inhalt mit Innenabstand. */
export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    // SidebarInset ist bereits das <main>-Element – hier nur ein Container
    <div className="flex-1 px-4 py-6 md:px-8 md:py-8">
      <div className="mx-auto w-full max-w-7xl">{children}</div>
    </div>
  );
}

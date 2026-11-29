/**
 * Ein Template startet bei jedem Seitenwechsel neu (ein Layout nicht). Deshalb blendet hier der Seiteninhalt
 * kurz ein (.page-enter in globals.css). Menü, Kopfzeile und Tab-Leiste liegen im Layout und bewegen sich nicht.
 */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-enter flex min-w-0 flex-1 flex-col">{children}</div>;
}

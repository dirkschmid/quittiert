/**
 * Alle Tastenkürzel der App an einer Stelle. Der Dialog (`?`), die Hilfe und die Befehlspalette lesen daraus.
 * Neue Kürzel hier eintragen, sonst findet sie niemand. `mod` steht für ⌘ (Mac) bzw. Strg.
 */
export type ShortcutKey = "mod" | string;
export type Shortcut = { keys: ShortcutKey[]; label: string };
export type ShortcutGroup = { title: string; items: Shortcut[] };

export const SHORTCUTS_EVENT = "quittiert:shortcuts";

export const shortcutGroups: ShortcutGroup[] = [
  {
    title: "Überall",
    items: [
      { keys: ["mod", "K"], label: "Suchen, Aktionen und Seiten öffnen" },
      { keys: ["mod", "B"], label: "Seitenleiste ein- und ausblenden" },
      { keys: ["?"], label: "Diese Liste anzeigen" },
    ],
  },
  {
    title: "Beim Bearbeiten",
    items: [
      { keys: ["mod", "S"], label: "Speichern (Rechnung, Angebot, Vorlage, Beleg)" },
      { keys: ["mod", "Enter"], label: "Beleg speichern und verbuchen" },
    ],
  },
  {
    title: "Kundenliste",
    items: [{ keys: ["/"], label: "Zur Suche springen" }],
  },
];

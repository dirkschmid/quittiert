"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { NO_COUNTS, type NavCounts } from "@/features/navigation/badges";

const CountsContext = createContext<NavCounts>(NO_COUNTS);
const SetCountsContext = createContext<(counts: NavCounts) => void>(() => {});

/** Hält die Menü-Zähler für Sidebar und Tab-Leiste. Bis die Zahlen da sind, erscheinen keine Pillen. */
export function NavCountsProvider({ children }: { children: React.ReactNode }) {
  const [counts, setCounts] = useState<NavCounts>(NO_COUNTS);
  return (
    <SetCountsContext value={setCounts}>
      <CountsContext value={counts}>{children}</CountsContext>
    </SetCountsContext>
  );
}

export function useNavCounts() {
  return useContext(CountsContext);
}

/** Übernimmt frische Zähler vom Server (läuft nach jeder Aktualisierung des Layouts erneut). */
export function NavCountsSync({ counts }: { counts: NavCounts }) {
  const set = useContext(SetCountsContext);
  const { overdue, inbox, bank } = counts;
  useEffect(() => {
    set({ overdue, inbox, bank });
  }, [overdue, inbox, bank, set]);
  return null;
}

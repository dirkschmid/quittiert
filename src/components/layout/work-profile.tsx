"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { NavItem, WorkModule } from "@/config/navigation";
import type { WorkProfile } from "@/features/setup/work-profile-fields";

const ALL: WorkProfile = { usesTime: true, usesProjects: true, usesTrips: true, usesRecurring: true };
const KEY: Record<WorkModule, keyof WorkProfile> = { time: "usesTime", projects: "usesProjects", trips: "usesTrips", recurring: "usesRecurring" };

const ProfileContext = createContext<WorkProfile>(ALL);
const SetProfileContext = createContext<(p: WorkProfile) => void>(() => {});

/**
 * Arbeitsweise für Menü, Neu-Menü, Handy-Menü und Suche (Entscheidung E5). Bis sie vom Server da ist, ist alles
 * sichtbar: Lieber kurz zu viel als ein Menü, das springt, weil etwas erst erscheint.
 */
export function WorkProfileProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<WorkProfile>(ALL);
  return (
    <SetProfileContext value={setProfile}>
      <ProfileContext value={profile}>{children}</ProfileContext>
    </SetProfileContext>
  );
}

/** Ist ein Menüpunkt mit dieser Arbeitsweise sichtbar? Punkte ohne Bereich immer. */
export function useVisible() {
  const p = useContext(ProfileContext);
  return (item: Pick<NavItem, "module">) => !item.module || p[KEY[item.module]];
}

export function WorkProfileSync({ profile }: { profile: WorkProfile }) {
  const set = useContext(SetProfileContext);
  const { usesTime, usesProjects, usesTrips, usesRecurring } = profile;
  useEffect(() => {
    set({ usesTime, usesProjects, usesTrips, usesRecurring });
  }, [usesTime, usesProjects, usesTrips, usesRecurring, set]);
  return null;
}

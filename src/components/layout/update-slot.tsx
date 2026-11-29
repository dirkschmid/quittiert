import { connection } from "next/server";
import { availableUpdate } from "@/lib/server/update-check-server";

/** Kleiner Hinweis unter der Version, wenn es eine neuere gibt. Wie aktualisieren: Einstellungen › System. */
export async function UpdateSlot() {
  await connection();
  const update = await availableUpdate();
  if (!update) return null;
  return (
    <a
      href="/einstellungen/system#update"
      className="mx-2 mb-1 block rounded-md bg-info-bg px-2 py-1.5 text-[11px] leading-snug text-info hover:underline group-data-[collapsible=icon]:hidden"
    >
      Version <span className="num font-medium">{update.version}</span> ist da
    </a>
  );
}

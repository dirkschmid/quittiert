import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { formatDateTimeShort } from "@/lib/format";
import type { BankConnectionView } from "./config";
import { SyncButton } from "./sync-button";

/** Zeile im Bankabgleich: wann zuletzt abgerufen wurde, oder was zu tun ist. */
export function SyncStatus({ connection }: { connection: BankConnectionView }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border bg-card px-6 py-3 text-sm max-md:px-4">
      <div className="min-w-0 flex-1 basis-60">
        {connection.error ? (
          <p className="flex items-start gap-2 text-status-open">
            <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> <span>{connection.error}</span>
          </p>
        ) : (
          <p>Vivid wird täglich abgerufen.</p>
        )}
        {connection.syncedAt && (
          <p className="text-xs text-muted-foreground">
            Zuletzt erfolgreich <span className="num">{formatDateTimeShort(connection.syncedAt)}</span> ·{" "}
            <Link href="/einstellungen/bankprofile" className="underline underline-offset-2">
              Verbindung
            </Link>
          </p>
        )}
      </div>
      <SyncButton />
    </div>
  );
}

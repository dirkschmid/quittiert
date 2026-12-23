"use client";

import { useState, useTransition } from "react";
import { TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { formatDate, formatDateTimeShort } from "@/lib/format";
import { connectBank, disconnectBank } from "./actions";
import type { BankConnectionView } from "./config";
import { SyncButton } from "./sync-button";

/** Einstellungen › Bank: Vivid Business mit einem API-Schlüssel verbinden, der nur lesen darf. */
export function ConnectionCard({ connection }: { connection: BankConnectionView | null }) {
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const disconnect = () =>
    start(async () => {
      const r = await disconnectBank();
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });

  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle>Umsätze automatisch abrufen</CardTitle>
        <CardDescription>
          Bisher für Vivid Business. quittiert holt einmal am Tag die gebuchten Umsätze der letzten 90 Tage. Andere Banken importierst du weiter als Datei im Bankabgleich.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        {connection && (
          <div className="space-y-3">
            <div className="space-y-1">
              <p className="font-medium">Vivid Business ist verbunden</p>
              {connection.error && (
                <p className="flex items-start gap-2 text-status-open">
                  <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> <span>{connection.error}</span>
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                Schlüssel eingetragen am <span className="num">{formatDate(connection.connectedAt)}</span>, gültig höchstens 180 Tage.
                {connection.syncedAt && (
                  <>
                    {" "}
                    Zuletzt abgerufen <span className="num">{formatDateTimeShort(connection.syncedAt)}</span>.
                  </>
                )}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <SyncButton />
              {!editing && (
                <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
                  Neuer Schlüssel
                </Button>
              )}
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button type="button" variant="ghost" size="sm" disabled={pending}>
                    Trennen
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Verbindung zu Vivid trennen?</AlertDialogTitle>
                    <AlertDialogDescription>quittiert löscht den Schlüssel und ruft nichts mehr ab. Schon abgerufene Umsätze bleiben. Lösch den Schlüssel danach auch in Vivid.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Abbrechen</AlertDialogCancel>
                    <AlertDialogAction onClick={disconnect}>Trennen</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>
        )}
        {(!connection || editing) && <KeyForm onDone={() => setEditing(false)} onCancel={connection ? () => setEditing(false) : undefined} />}
      </CardContent>
    </Card>
  );
}

function KeyForm({ onDone, onCancel }: { onDone: () => void; onCancel?: () => void }) {
  const [key, setKey] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await connectBank(key);
          if (r.ok) {
            toast.success(r.message);
            setKey("");
            setError(null);
            onDone();
          } else if (r.fieldErrors?.apiKey) setError(r.fieldErrors.apiKey[0]);
          else toast.error(r.message);
        });
      }}
    >
      <ol className="list-decimal space-y-1 pl-5 text-muted-foreground">
        <li>Melde dich im Browser bei Vivid Business an und öffne „API“ unter „Alle Services“. Der Zugang gehört zu den bezahlten Tarifen.</li>
        <li>
          Leg einen Schlüssel mit genau zwei Rechten an: <code className="font-mono text-xs">accounts:read</code> und <code className="font-mono text-xs">transactions:read</code>. Damit kann quittiert nur lesen, nichts überweisen.
        </li>
        <li>Kopier den Schlüssel hierher. Vivid zeigt ihn nur einmal.</li>
      </ol>
      <Field data-invalid={!!error || undefined}>
        <FieldLabel htmlFor="bank-api-key">API-Schlüssel</FieldLabel>
        <Input id="bank-api-key" type="password" autoComplete="off" spellCheck={false} value={key} onChange={(e) => setKey(e.target.value)} placeholder="vivid_sk_…" className="max-w-md" aria-invalid={!!error || undefined} />
        {error && <FieldError>{error}</FieldError>}
      </Field>
      <p className="text-xs text-muted-foreground">Der Schlüssel liegt nur auf deinem Server, nicht in der Datenbank und nicht in der Datensicherung.</p>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending || !key.trim()}>
          {pending && <Spinner />} Prüfen und verbinden
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
            Abbrechen
          </Button>
        )}
      </div>
    </form>
  );
}

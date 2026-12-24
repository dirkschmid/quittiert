"use client";

import { useState, useTransition } from "react";
import { Ban, Check, Copy, KeyRound, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { formatDate } from "@/lib/format";
import { createAiAccessAction, revokeAiAccessAction } from "./actions";

export type AiAccessItem = { id: string; name: string; keyPrefix: string; createdAt: string; lastUsedAt: string | null; revokedAt: string | null };

function CopyField({ label, value, hint }: { label: string; value: string; hint?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast.success(`${label} kopiert`);
    } catch {
      toast.error("Kopieren nicht möglich", { description: "Bitte markieren und mit ⌘C kopieren." });
    }
  };
  return (
    <div className="space-y-1">
      <p className="text-sm font-medium">{label}</p>
      <div className="flex min-w-0 items-start gap-2 rounded-lg border bg-muted/40 px-3 py-2">
        <code className="min-w-0 flex-1 text-xs break-all">{value}</code>
        <Button variant="ghost" size="icon-sm" onClick={copy} aria-label={`${label} kopieren`}>
          {copied ? <Check /> : <Copy />}
        </Button>
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Zugänge anlegen, einmalig den Schlüssel mit Einrichtungshilfe zeigen, Zugänge sperren */
export function AiAccessManager({ accesses, mcpUrl }: { accesses: AiAccessItem[]; mcpUrl: string }) {
  const [name, setName] = useState("Claude");
  const [created, setCreated] = useState<{ key: string; name: string } | null>(null);
  const [pending, start] = useTransition();

  const create = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const r = await createAiAccessAction(name);
      if (!r.ok || !r.data) return void toast.error(r.message);
      setCreated(r.data);
      setName("");
    });
  };

  const revoke = (a: AiAccessItem) =>
    start(async () => {
      const r = await revokeAiAccessAction(a.id);
      if (r.ok) toast.success(`${a.name} gesperrt`, { description: "Der Schlüssel funktioniert ab sofort nicht mehr." });
      else toast.error(r.message);
    });

  const slug = (created?.name ?? "quittiert").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "quittiert";

  return (
    <div className="space-y-5">
      <form onSubmit={create} className="flex flex-wrap items-end gap-2">
        <div className="min-w-48 flex-1 space-y-1.5 sm:max-w-xs">
          <Label htmlFor="ai-access-name">Name des Zugangs</Label>
          <Input id="ai-access-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. Claude" maxLength={60} />
        </div>
        <Button type="submit" disabled={pending || !name.trim()}>
          <Plus /> Zugang anlegen
        </Button>
      </form>

      {accesses.length === 0 ? (
        <p className="text-sm text-muted-foreground">Noch kein Zugang. Leg einen für jeden Assistenten an, den du verbinden willst.</p>
      ) : (
        <ul className="divide-y rounded-lg border text-sm">
          {accesses.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2.5">
              <KeyRound className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 font-medium">
                  {a.name}
                  {a.revokedAt && <Badge variant="outline">gesperrt</Badge>}
                </span>
                <span className="block text-xs text-muted-foreground">
                  <code>{a.keyPrefix}…</code> · angelegt {formatDate(a.createdAt)} ·{" "}
                  {a.revokedAt ? `gesperrt ${formatDate(a.revokedAt)}` : a.lastUsedAt ? `zuletzt genutzt ${formatDate(a.lastUsedAt)}` : "noch nicht genutzt"}
                </span>
              </span>
              {!a.revokedAt && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="outline" size="sm" disabled={pending}>
                      <Ban /> Sperren
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>{a.name} sperren?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Der Schlüssel funktioniert danach nicht mehr, der Assistent kann nichts mehr lesen oder anlegen. Entwürfe, die er angelegt hat, bleiben erhalten. Für einen neuen Zugang legst du einen neuen Schlüssel an.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Abbrechen</AlertDialogCancel>
                      <AlertDialogAction variant="destructive" onClick={() => revoke(a)}>Zugang sperren</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
            </li>
          ))}
        </ul>
      )}

      <Dialog open={!!created} onOpenChange={(o) => !o && setCreated(null)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Zugang für {created?.name} angelegt</DialogTitle>
            <DialogDescription>Der Schlüssel erscheint nur jetzt. Kopiere, was du für deinen Assistenten brauchst; später legst du sonst einen neuen Zugang an.</DialogDescription>
          </DialogHeader>
          {created && (
            <div className="min-w-0 space-y-4">
              <CopyField
                label="Adresse für claude.ai und die Claude-App"
                value={`${mcpUrl}/${created.key}`}
                hint="Einstellungen › Connectors › Eigenen Connector hinzufügen, diese Adresse einfügen. Der Schlüssel steckt in der Adresse."
              />
              <CopyField
                label="Befehl für Claude Code"
                value={`claude mcp add --transport http ${slug} ${mcpUrl} --header "Authorization: Bearer ${created.key}"`}
                hint="Im Terminal ausführen. Der Schlüssel geht hier als Header mit, nicht in der Adresse."
              />
              <CopyField label="Andere Assistenten: Adresse und Schlüssel" value={`${mcpUrl}\nAuthorization: Bearer ${created.key}`} />
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setCreated(null)}>Fertig</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

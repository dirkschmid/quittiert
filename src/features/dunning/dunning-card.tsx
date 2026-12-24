"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BellRing, Check, Copy, FileDown } from "lucide-react";
import { toast } from "sonner";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { addDaysIso, DUNNING_LEVELS, dunningAmounts, dunningEmail, nextDunningLevel, type DunningLevel } from "@/lib/dunning";
import { formatCurrency, formatDate } from "@/lib/format";
import { todayInput } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { createDunningNotice } from "./actions";

type Notice = { id: string; level: DunningLevel; issuedAt: string; dueDate: string; gross: number; paid: number; open: number; fee: number; totalDue: number };

/**
 * Mahnwesen an der Rechnung: Historie mit PDF und Mahntext, Button für die nächste Stufe.
 * Stufe 1 Zahlungserinnerung (kostenlos), Stufe 2 1. Mahnung, Stufe 3 letzte Zahlungsaufforderung.
 */
export function DunningCard({
  documentId,
  invoiceNumber,
  invoiceDate,
  originalDueDate,
  gross,
  paid,
  overdue,
  notices,
  settings,
  mail,
}: {
  documentId: string;
  invoiceNumber: string;
  invoiceDate: string;
  originalDueDate: string | null;
  gross: number;
  paid: number;
  overdue: boolean;
  notices: Notice[];
  settings: { feeLevel2: number; feeLevel3: number; days: number };
  mail: { salutation: string; iban: string | null; senderName: string; companyName: string; firstPerson?: boolean };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirm, setConfirm] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const open = Math.max(0, Math.round((gross - paid) * 100) / 100);
  const next = nextDunningLevel(notices.map((n) => n.level));
  const canCreate = overdue && open > 0 && !!next;
  const preview = next ? dunningAmounts(next, gross, paid, settings, notices.map((n) => n.fee)) : null;
  const previewDue = addDaysIso(todayInput(), settings.days);
  const last = notices.at(-1);
  const deadlineRunning = last && last.dueDate >= todayInput();

  const copyText = async (n: Notice) => {
    const earlierFees = Math.round((n.totalDue - n.open - n.fee) * 100) / 100;
    const m = dunningEmail({ level: n.level, invoiceNumber, invoiceDate, originalDueDate, gross: n.gross, paid: n.paid, open: n.open, fee: n.fee, earlierFees, totalDue: n.totalDue, dueDate: n.dueDate, ...mail });
    try {
      await navigator.clipboard.writeText(`Betreff: ${m.subject}\n\n${m.body}`);
      setCopied(n.id);
      setTimeout(() => setCopied((c) => (c === n.id ? null : c)), 2000);
      toast.success("Mahntext kopiert", { description: "Betreff steht in der ersten Zeile. Jetzt in Proton Mail einfügen und das PDF anhängen." });
    } catch {
      toast.error("Kopieren nicht möglich");
    }
  };

  const create = () =>
    startTransition(async () => {
      const res = await createDunningNotice(documentId);
      setConfirm(false);
      if (!res.ok) return void toast.error(res.message);
      toast.success(res.message, { description: "PDF herunterladen und den Mahntext kopieren – beides findest du unten in der Karte." });
      router.refresh();
    });

  if (!canCreate && notices.length === 0) return null;

  return (
    <Card className={cn("gap-4 shadow-none", canCreate && "ring-status-overdue/30")}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BellRing className="size-4 text-status-overdue" aria-hidden /> Mahnwesen
        </CardTitle>
        <CardDescription>
          {canCreate ? `${originalDueDate ? `Fällig am ${formatDate(originalDueDate)}, jetzt überfällig` : "Überfällig"}. Offen: ${formatCurrency(open)}.` : notices.length && open <= 0 ? "Bezahlt – keine weitere Mahnung nötig." : "Alle Stufen verschickt."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {notices.length > 0 && (
          <ol className="space-y-2.5">
            {notices.map((n) => (
              <li key={n.id} className="flex items-center gap-2 text-sm">
                <span className="num flex size-6 shrink-0 items-center justify-center rounded-full bg-status-overdue-bg text-xs font-medium text-status-overdue">{n.level}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{DUNNING_LEVELS[n.level].short}</p>
                  <p className="num text-xs text-muted-foreground">
                    {formatDate(n.issuedAt)} · {formatCurrency(n.totalDue)} bis {formatDate(n.dueDate)}
                  </p>
                </div>
                <Button variant="ghost" size="icon-sm" asChild>
                  <a href={`/api/dokumente/${documentId}/mahnungen/${n.id}`} aria-label={`${DUNNING_LEVELS[n.level].short} als PDF`}>
                    <FileDown />
                  </a>
                </Button>
                <Button variant="ghost" size="icon-sm" onClick={() => copyText(n)} aria-label="Mahntext für Proton Mail kopieren" className={cn(copied === n.id && "text-status-paid")}>
                  {copied === n.id ? <Check /> : <Copy />}
                </Button>
              </li>
            ))}
          </ol>
        )}
        {canCreate && next && (
          <>
            {deadlineRunning && <p className="text-xs text-status-open">Die Frist der letzten Mahnung läuft noch bis {formatDate(last!.dueDate)}.</p>}
            <Button variant="outline" className="w-full" onClick={() => setConfirm(true)} disabled={pending}>
              {pending ? <Spinner /> : <BellRing />} {DUNNING_LEVELS[next].action}
            </Button>
          </>
        )}
        {last && (
          <Button variant="outline" size="sm" className="w-full" onClick={() => copyText(last)}>
            {copied === last.id ? <Check /> : <Copy />} Mahntext für Proton Mail kopieren
          </Button>
        )}
      </CardContent>

      {next && preview && (
        <AlertDialog open={confirm} onOpenChange={setConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{DUNNING_LEVELS[next].title} erstellen?</AlertDialogTitle>
              <AlertDialogDescription>Das PDF wird im Design deiner Rechnungsvorlage erstellt und archiviert. Danach lädst du es herunter und verschickst es mit dem kopierten Text.</AlertDialogDescription>
            </AlertDialogHeader>
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 rounded-lg border bg-muted/30 p-4 text-sm">
              <dt className="text-muted-foreground">Offener Rechnungsbetrag</dt>
              <dd className="amount">{formatCurrency(preview.open)}</dd>
              {preview.earlierFees > 0 && (
                <>
                  <dt className="text-muted-foreground">Frühere Mahngebühren</dt>
                  <dd className="amount">{formatCurrency(preview.earlierFees)}</dd>
                </>
              )}
              <dt className="text-muted-foreground">Mahngebühr</dt>
              <dd className="amount">{formatCurrency(preview.fee)}</dd>
              <dt className="font-medium">Zu zahlen bis {formatDate(previewDue)}</dt>
              <dd className="amount font-semibold">{formatCurrency(preview.totalDue)}</dd>
            </dl>
            <p className="text-xs text-muted-foreground">
              Mahngebühren sind nur in Höhe tatsächlicher Kosten durchsetzbar. Höhe und Frist stellst du in den Einstellungen unter „Standards → Mahnwesen“ ein.
            </p>
            <AlertDialogFooter>
              <AlertDialogCancel>Abbrechen</AlertDialogCancel>
              <AlertDialogAction onClick={create}>Erstellen</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </Card>
  );
}

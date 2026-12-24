"use client";

import { useMemo, useState, useTransition } from "react";
import { GuideLink } from "@/features/guides/guide-link";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, HardDrive, Plus, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
import { parseDecimal } from "@/lib/calc";
import { todayInput } from "@/lib/dates";
import { bookValueAt, contributionValue, presetOf, USEFUL_LIFE_PRESETS } from "@/lib/depreciation";
import { formatCurrency, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { createAssetFromReceiptAction, createContributionAction, deleteAssetAction, disposeAssetAction, undoDisposalAction } from "./actions";
import type { AssetRow, DisposalKind } from "./core";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

type FromReceipt = { id: string; name: string; date: string; cost: number; label: string };

const DISPOSAL: Record<DisposalKind, string> = { SALE: "verkauft", WITHDRAWAL: "entnommen", SCRAP: "ausgemustert" };

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

const lifeLabel = (months: number) => (months % 12 === 0 ? `${months / 12} ${months === 12 ? "Jahr" : "Jahre"}` : `${months} Monate`);

/** Nutzungsdauer: Vorlage aus der AfA-Tabelle oder eigene Angabe in Jahren */
function LifeFields({ category, setCategory, years, setYears }: { category: string; setCategory: (v: string) => void; years: string; setYears: (v: string) => void }) {
  const preset = presetOf(category);
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div className={cn("space-y-1.5", preset ? "sm:col-span-3" : "sm:col-span-2")}>
        <Label htmlFor="asset-category">Art des Geräts</Label>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger id="asset-category" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {USEFUL_LIFE_PRESETS.map((p) => (
              <SelectItem key={p.key} value={p.key}>
                {p.label} · {p.years} {p.years === 1 ? "Jahr" : "Jahre"}
              </SelectItem>
            ))}
            <SelectItem value="custom">Anderes: Nutzungsdauer selbst angeben</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {/* Bei einer Vorlage steht die Dauer schon in der Auswahl */}
      {!preset && (
        <div className="space-y-1.5">
          <Label htmlFor="asset-years">Nutzungsdauer (Jahre)</Label>
          <Input id="asset-years" inputMode="numeric" value={years} onChange={(e) => setYears(e.target.value)} />
        </div>
      )}
      <p className="text-xs text-muted-foreground sm:col-span-3">
        {preset
          ? `${preset.example}. Quelle: ${preset.source}.${preset.fullFirstYear ? " Wird im Jahr der Anschaffung voll abgesetzt." : " Abgesetzt wird monatsgenau ab dem Anschaffungsmonat."}`
          : "Die Nutzungsdauer steht in der amtlichen AfA-Tabelle; im Zweifel frag deine Steuerberatung."}
      </p>
    </div>
  );
}

export function AssetsManager({ assets, fromReceipt, startContribution = false, smallBusiness, year }: { assets: AssetRow[]; fromReceipt: FromReceipt | null; startContribution?: boolean; smallBusiness: boolean; year: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState<"receipt" | "contribution" | null>(fromReceipt ? "receipt" : startContribution ? "contribution" : null);
  const [expanded, setExpanded] = useState<string | null>(null);
  // Abgang erfassen
  const [disposing, setDisposing] = useState<AssetRow | null>(null);
  const [disposalKind, setDisposalKind] = useState<DisposalKind>("SALE");
  const [disposalDate, setDisposalDate] = useState(todayInput());
  const [disposalValue, setDisposalValue] = useState("");
  const restPreview = disposing && disposalDate >= disposing.acquiredAt ? bookValueAt({ ...disposing, disposedAt: disposalDate }, disposalDate) : null;
  const dispose = () =>
    start(async () => {
      if (!disposing) return;
      const r = await disposeAssetAction(disposing.id, { kind: disposalKind, date: disposalDate, value: disposalValue.trim() ? parseDecimal(disposalValue) : null });
      if (!r.ok) return void toast.error(r.message);
      toast.success(r.message);
      setDisposing(null);
      setDisposalValue("");
    });
  const undo = (a: AssetRow) =>
    start(async () => {
      const r = await undoDisposalAction(a.id);
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });

  // Formular: Kauf (aus Beleg) und Einlage teilen sich Name und Nutzungsdauer
  const [name, setName] = useState(fromReceipt?.name ?? "");
  const [category, setCategory] = useState("computer");
  const [years, setYears] = useState("3");
  const [acquiredAt, setAcquiredAt] = useState(fromReceipt?.date ?? todayInput());
  const [privateAcquiredAt, setPrivateAcquiredAt] = useState("");
  const [privateCost, setPrivateCost] = useState("");
  const [contributedAt, setContributedAt] = useState(todayInput());
  const [fairValue, setFairValue] = useState("");

  const lifeMonths = (presetOf(category)?.years ?? (Number(years) || 0)) * 12;
  const preview = useMemo(() => {
    if (open !== "contribution" || !privateAcquiredAt || !contributedAt || !(parseDecimal(privateCost) > 0) || !lifeMonths) return null;
    return contributionValue({
      privateCost: parseDecimal(privateCost),
      privateAcquiredAt,
      contributedAt,
      usefulLifeMonths: lifeMonths,
      fairValue: fairValue.trim() ? parseDecimal(fairValue) : null,
    });
  }, [open, privateAcquiredAt, contributedAt, privateCost, fairValue, lifeMonths]);

  const close = () => {
    setOpen(null);
    if (fromReceipt || startContribution) router.replace("/anlagen");
  };

  const life = { category, usefulLifeYears: Number(years) || null };
  const submit = () =>
    start(async () => {
      const r =
        open === "receipt" && fromReceipt
          ? await createAssetFromReceiptAction({ receiptId: fromReceipt.id, name, acquiredAt, ...life })
          : await createContributionAction({ name, privateAcquiredAt, privateCost: parseDecimal(privateCost), contributedAt, fairValue: fairValue.trim() ? parseDecimal(fairValue) : null, ...life });
      if (!r.ok) return void toast.error(r.message);
      toast.success(r.message);
      close();
      setName("");
    });

  const remove = (a: AssetRow) =>
    start(async () => {
      const r = await deleteAssetAction(a.id);
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
    });

  return (
    <div className="space-y-6">
      <Card className="shadow-none">
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <CardTitle>Anlagenverzeichnis</CardTitle>
            <CardDescription>
              Ein gekauftes Gerät erfasst du am Beleg mit „Als Anlage erfassen“. {smallBusiness ? "Als Kleinunternehmer zählt der Bruttopreis." : "Die Vorsteuer ziehst du trotzdem sofort ab."}
            </CardDescription>
          </div>
          <Button variant="outline" onClick={() => setOpen("contribution")}>
            <Plus /> Gerät aus Privatbesitz einlegen
          </Button>
        </CardHeader>
        <CardContent>
          {assets.length === 0 ? (
            <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
              Noch keine Anlagen. Gekaufte Geräte kommen über ihren <Link href="/belege" className="underline underline-offset-4 hover:text-foreground">Beleg</Link> hierher, private über „Gerät aus Privatbesitz einlegen“.
              <GuideLink slug="anlagen" className="mt-2 flex justify-center" />
            </p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {assets.map((a) => {
                const thisYear = a.schedule.find((s) => s.year === year);
                const before = a.schedule.filter((s) => s.year < year).at(-1);
                const restEnd = thisYear?.bookValueEnd ?? (a.schedule.at(-1) && a.schedule.at(-1)!.year < year ? 0 : (before?.bookValueEnd ?? a.cost));
                const isOpen = expanded === a.id;
                return (
                  <li key={a.id} id={a.id} className="scroll-mt-24">
                    <button
                      type="button"
                      onClick={() => setExpanded(isOpen ? null : a.id)}
                      aria-expanded={isOpen}
                      className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-left text-sm outline-none hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <HardDrive className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2 font-medium">
                          {a.name}
                          {a.kind === "CONTRIBUTION" && <Badge variant="outline">Einlage</Badge>}
                          {a.disposedAt && <Badge variant="secondary">{DISPOSAL[a.disposalKind ?? "SCRAP"]}</Badge>}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {a.kind === "CONTRIBUTION" ? "eingelegt" : "angeschafft"} {formatDate(a.acquiredAt)} · <span className="num">{formatCurrency(a.cost)}</span> · {lifeLabel(a.usefulLifeMonths)}
                          {a.fullFirstYear && " · voll im ersten Jahr"}
                        </span>
                      </span>
                      <span className="text-right">
                        <span className="num block font-medium">{formatCurrency(thisYear?.amount ?? 0)}</span>
                        <span className="block text-xs text-muted-foreground">AfA {year}</span>
                        <span className="num block text-xs text-muted-foreground sm:hidden">Rest {formatCurrency(restEnd)}</span>
                      </span>
                      <span className="hidden text-right sm:block">
                        <span className="num block">{formatCurrency(restEnd)}</span>
                        <span className="block text-xs text-muted-foreground">Restwert Ende {year}</span>
                      </span>
                      <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", isOpen && "rotate-180")} aria-hidden />
                    </button>
                    {isOpen && (
                      <div className="space-y-3 border-t bg-muted/20 px-4 py-3 text-sm">
                        <table className="w-full max-w-md text-sm">
                          <thead>
                            <tr className="text-left text-xs text-muted-foreground">
                              <th className="py-1 font-medium">Jahr</th>
                              <th className="py-1 text-right font-medium">AfA</th>
                              <th className="py-1 text-right font-medium">Restwert am Jahresende</th>
                            </tr>
                          </thead>
                          <tbody>
                            {a.schedule.map((s) => (
                              <tr key={s.year} className={cn(s.year === year && "font-medium")}>
                                <td className="py-0.5">{s.year}</td>
                                <td className="num py-0.5 text-right">{formatCurrency(s.amount)}</td>
                                <td className="num py-0.5 text-right">{formatCurrency(s.bookValueEnd)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {a.kind === "CONTRIBUTION" && a.privateCost != null && a.privateAcquiredAt && (
                          <p className="text-xs text-muted-foreground">
                            Privat gekauft am {formatDate(a.privateAcquiredAt)} für <span className="num">{formatCurrency(a.privateCost)}</span>; der Einlagewert berücksichtigt die Zeit bis zur Einlage (§ 6 Abs. 1 Nr. 5 EStG).
                          </p>
                        )}
                        {a.disposedAt && (
                          <p className="text-xs text-muted-foreground">
                            {cap(DISPOSAL[a.disposalKind ?? "SCRAP"])} am {formatDate(a.disposedAt)}: Restbuchwert <span className="num">{formatCurrency(a.restAtDisposal ?? 0)}</span> als Ausgabe
                            {a.disposalKind === "WITHDRAWAL" && a.disposalProceeds != null && <>, Zeitwert <span className="num">{formatCurrency(a.disposalProceeds)}</span> als Einnahme</>}
                            {a.disposalKind === "SALE" && ", der Erlös zählt über deine Rechnung an den Käufer"}.
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-2">
                          {a.disposedAt ? (
                            <Button variant="outline" size="sm" onClick={() => undo(a)} disabled={pending}>
                              <Undo2 /> Abgang zurücknehmen
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setDisposing(a);
                                setDisposalKind("SALE");
                                setDisposalDate(todayInput());
                              }}
                            >
                              Verkauft, entnommen oder ausgemustert
                            </Button>
                          )}
                          {a.receipt && (
                            <Button variant="outline" size="sm" asChild>
                              <Link href={`/belege/${a.receipt.id}`}>Beleg: {a.receipt.label}</Link>
                            </Button>
                          )}
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="outline" size="sm" disabled={pending}>
                                <Trash2 /> Anlage entfernen
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>{a.name} entfernen?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  {a.receipt
                                    ? "Der Beleg zählt danach wieder ganz als Ausgabe im Monat der Zahlung. Hast du für ein abgeschlossenes Jahr schon die EÜR abgegeben, ändert sich deren Ergebnis."
                                    : "Die Abschreibung entfällt. Hast du für ein abgeschlossenes Jahr schon die EÜR abgegeben, ändert sich deren Ergebnis."}{" "}
                                  Die Änderung steht im Änderungsprotokoll.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Abbrechen</AlertDialogCancel>
                                <AlertDialogAction variant="destructive" onClick={() => remove(a)}>Entfernen</AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!open} onOpenChange={(o) => !o && close()}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{open === "receipt" ? "Als Anlage erfassen" : "Gerät aus Privatbesitz einlegen"}</DialogTitle>
            <DialogDescription>
              {open === "receipt" && fromReceipt
                ? `${fromReceipt.label}: ${formatCurrency(fromReceipt.cost)} ${smallBusiness ? "brutto" : "netto"} werden über die Nutzungsdauer abgesetzt.`
                : "Für Geräte, die du vor der Selbstständigkeit privat gekauft hast und jetzt beruflich nutzt. Abgesetzt wird nur, was nach der privaten Nutzung noch übrig ist."}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="asset-name">Bezeichnung</Label>
              <Input id="asset-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="z. B. MacBook Pro 14" maxLength={120} />
            </div>
            {open === "receipt" ? (
              <div className="space-y-1.5">
                <Label htmlFor="asset-date">Anschaffungsdatum</Label>
                <Input id="asset-date" type="date" value={acquiredAt} onChange={(e) => setAcquiredAt(e.target.value)} className="w-44" />
                <p className="text-xs text-muted-foreground">Meist das Rechnungs- oder Lieferdatum. Ab diesem Monat läuft die Abschreibung.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="asset-private-date">Privat gekauft am</Label>
                  <Input id="asset-private-date" type="date" value={privateAcquiredAt} onChange={(e) => setPrivateAcquiredAt(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="asset-private-cost">Kaufpreis (brutto)</Label>
                  <Input id="asset-private-cost" inputMode="decimal" value={privateCost} onChange={(e) => setPrivateCost(e.target.value)} placeholder="0,00" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="asset-contributed">Beruflich genutzt ab</Label>
                  <Input id="asset-contributed" type="date" value={contributedAt} onChange={(e) => setContributedAt(e.target.value)} />
                </div>
              </div>
            )}
            <LifeFields category={category} setCategory={setCategory} years={years} setYears={setYears} />
            {open === "contribution" && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="asset-fair">Heutiger Zeitwert (optional)</Label>
                  <Input id="asset-fair" inputMode="decimal" value={fairValue} onChange={(e) => setFairValue(e.target.value)} placeholder="was du beim Verkauf etwa bekämst" className="w-full sm:w-80" />
                  <p className="text-xs text-muted-foreground">Nur nötig, wenn das Gerät älter als drei Jahre ist oder heute weniger wert ist als berechnet.</p>
                </div>
                {preview && (
                  <p role="status" className="rounded-lg border bg-muted/30 px-3 py-2 text-sm">
                    {preview.needsFairValue
                      ? "Älter als drei Jahre: Es zählt der heutige Zeitwert. Bitte oben eintragen."
                      : preview.value > 0
                        ? `Einlagewert ${formatCurrency(preview.value)}, abgeschrieben über die restlichen ${preview.remainingMonths} Monate.`
                        : `Nichts abzuschreiben: Nach ${preview.elapsedMonths} Monaten ist die Nutzungsdauer vorbei, der Einlagewert ist 0 €.`}
                  </p>
                )}
              </>
            )}
            <p className="text-xs text-muted-foreground">Die App rechnet nach den üblichen Regeln; bei Grenzfällen (gemischte Nutzung, Pkw, Einlage) lohnt eine kurze Rückfrage bei deiner Steuerberatung.</p>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={close}>
              Abbrechen
            </Button>
            <Button onClick={submit} disabled={pending || !name.trim()}>
              {open === "receipt" ? "Als Anlage erfassen" : preview && preview.value <= 0 && !preview.needsFairValue ? "Verstanden" : "Einlegen"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={!!disposing} onOpenChange={(o) => !o && setDisposing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Abgang: {disposing?.name}</DialogTitle>
            <DialogDescription>Die Abschreibung läuft bis einschließlich des Abgangsmonats. Was dann noch übrig ist (Restbuchwert), zählt als Ausgabe.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <RadioGroup value={disposalKind} onValueChange={(v) => setDisposalKind(v as DisposalKind)} aria-label="Was ist mit dem Gerät passiert?">
              {(
                [
                  ["SALE", "Verkauft", "Den Erlös erfasst du als Rechnung an den Käufer; so stimmt auch die Umsatzsteuer."],
                  ["WITHDRAWAL", "Privat übernommen (Entnahme)", "Du nutzt es künftig privat. Der heutige Zeitwert zählt als Einnahme."],
                  ["SCRAP", "Defekt oder entsorgt", "Nichts mehr wert; nur der Restbuchwert zählt als Ausgabe."],
                ] as const
              ).map(([value, label, hint]) => (
                <label key={value} className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-[[data-state=checked]]:border-primary">
                  <RadioGroupItem value={value} className="mt-0.5" />
                  <span className="text-sm">
                    <span className="block font-medium">{label}</span>
                    <span className="block text-xs text-muted-foreground">{hint}</span>
                  </span>
                </label>
              ))}
            </RadioGroup>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="disposal-date">Datum</Label>
                <Input id="disposal-date" type="date" value={disposalDate} onChange={(e) => setDisposalDate(e.target.value)} />
              </div>
              {disposalKind !== "SCRAP" && (
                <div className="space-y-1.5">
                  <Label htmlFor="disposal-value">{disposalKind === "WITHDRAWAL" ? "Zeitwert" : "Verkaufspreis (zur Info)"}</Label>
                  <Input id="disposal-value" inputMode="decimal" value={disposalValue} onChange={(e) => setDisposalValue(e.target.value)} placeholder="0,00" />
                </div>
              )}
            </div>
            {restPreview != null && (
              <p role="status" className="rounded-lg border bg-muted/30 px-3 py-2 text-sm">
                Restbuchwert am {formatDate(disposalDate)}: <span className="num font-medium">{formatCurrency(restPreview)}</span>, zählt als Ausgabe.
              </p>
            )}
            {disposalKind === "WITHDRAWAL" && !smallBusiness && (
              <p className="text-xs text-muted-foreground">Regelbesteuert: Auf die Entnahme fällt Umsatzsteuer an, die die Voranmeldung der App nicht enthält. Bitte mit deiner Steuerberatung klären.</p>
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDisposing(null)}>
              Abbrechen
            </Button>
            <Button onClick={dispose} disabled={pending}>
              Abgang erfassen
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

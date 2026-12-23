"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Download, FileSpreadsheet, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { recentPeriods, type PeriodKind } from "@/lib/periods";

/**
 * „CSV-Export (DATEV-Format)“: Buchungsstapel eines Monats, Quartals oder Jahres herunterladen, auf Wunsch als ZIP
 * mit den Rechnungen bzw. Belegen im Aufbau der Ablage (Dateiname mit derselben Nummer wie im Belegfeld).
 */
export function DatevExportDialog({ art, datevConfigured, defaultKind = "month" }: { art: "rechnungen" | "belege"; datevConfigured: boolean; defaultKind?: PeriodKind }) {
  const [kind, setKind] = useState<PeriodKind>(defaultKind);
  const periods = useMemo(() => recentPeriods(kind, kind === "month" ? 13 : kind === "quarter" ? 8 : 3), [kind]);
  const [key, setKey] = useState(periods[0].key);
  const period = periods.find((p) => p.key === key) ?? periods[0];
  const [withFiles, setWithFiles] = useState(true);
  const href = `/api/export/datev?art=${art}&von=${period.from}&bis=${period.to}${withFiles ? "&dateien=1" : ""}`;
  const filesLabel = art === "rechnungen" ? "Rechnungen als PDF beilegen" : "Belege beilegen";

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" className="h-9 text-muted-foreground">
          <FileSpreadsheet /> DATEV-Export
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>DATEV-Export {art === "rechnungen" ? "Ausgangsrechnungen" : "Eingangsbelege"}</DialogTitle>
          <DialogDescription>Buchungsstapel (EXTF 700, SKR03) für den Import beim Steuerberater.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Tabs filter
            value={kind}
            onValueChange={(v) => {
              setKind(v as PeriodKind);
              setKey(recentPeriods(v as PeriodKind, 1)[0].key);
            }}
          >
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="month">Monat</TabsTrigger>
              <TabsTrigger value="quarter">Quartal</TabsTrigger>
              <TabsTrigger value="year">Jahr</TabsTrigger>
            </TabsList>
          </Tabs>
          <Field>
            <FieldLabel htmlFor="datev-period">Zeitraum</FieldLabel>
            <Select value={period.key} onValueChange={setKey}>
              <SelectTrigger id="datev-period" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {periods.map((p) => (
                  <SelectItem key={p.key} value={p.key}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 space-y-0.5">
              <label htmlFor="datev-files" className="block text-sm font-medium">
                {filesLabel}
              </label>
              <p className="text-sm text-muted-foreground">Als ZIP, Dateinamen mit derselben Nummer wie in der Buchung.</p>
            </div>
            <Switch id="datev-files" checked={withFiles} onCheckedChange={setWithFiles} />
          </div>
          <ul className="space-y-1 rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
            {art === "rechnungen" ? (
              <>
                <li>• Festgeschriebene Rechnungen: Debitor an 8400 / 8300 (je Steuersatz)</li>
                <li>• Zahlungseingänge im Zeitraum: 1200 Bank an Debitor</li>
              </>
            ) : (
              <>
                <li>• Verbuchte Belege: Aufwandskonto an 1600, BU 9 (19 %) / 8 (7 %)</li>
                <li>• Zahlungen im Zeitraum: 1600 an 1200 Bank</li>
              </>
            )}
            <li>• Kodierung Windows-1252, Trennzeichen Semikolon</li>
          </ul>
          {!datevConfigured && (
            <p className="flex gap-2 rounded-lg bg-status-open-bg p-3 text-xs text-status-open">
              <Info className="mt-px size-3.5 shrink-0" />
              <span>
                Berater- und Mandantennummer fehlen – es werden Platzhalter (1001 / 1) verwendet.{" "}
                <Link href="/einstellungen" className="font-medium underline-offset-2 hover:underline">
                  In den Einstellungen ergänzen
                </Link>
              </span>
            </p>
          )}
        </div>
        <DialogFooter>
          <Button asChild>
            <a href={href} download>
              <Download /> {period.label} herunterladen
            </a>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

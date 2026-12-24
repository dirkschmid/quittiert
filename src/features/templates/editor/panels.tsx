"use client";

import { useId, useState } from "react";
import Link from "next/link";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowUpRight,
  Check,
  PanelRight,
  PanelTop,
  Rows2,
  Rows4,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { CompanySettingsData } from "@/features/settings/queries";
import { cn } from "@/lib/utils";
import { FONT_STACKS } from "../fonts";
import { autoFooterColumns, editorialFooter } from "../footer";
import {
  COLOR_PRESETS,
  FONT_OPTIONS,
  TEMPLATE_PRESETS,
  presetOf,
  type TemplateConfig,
  type TemplatePreset,
  type TemplateStyle,
} from "../types";
import { ColorInput, PanelSection, SwitchRow } from "./controls";
import { LogoDropzone } from "./logo-dropzone";
import { TemplateThumb } from "../template-thumb";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { GermanReference, LanguageSwitch } from "@/components/language-switch";
import type { DocLang } from "@/lib/doc-i18n";
import { templateText } from "../default-texts";

export type SetField = <K extends keyof TemplateConfig>(
  key: K,
  value: TemplateConfig[K],
) => void;
type PanelProps = { config: TemplateConfig; set: SetField };

/* ───────────────────────── Tab 1 – Design & Logo ───────────────────────── */

export function DesignPanel({ config: t, set }: PanelProps) {
  const applyStyle = (style: TemplateStyle) =>
    (Object.keys(style) as (keyof TemplateStyle)[]).forEach((k) =>
      set(k, style[k]),
    );
  return (
    <>
      <PanelSection
        title="Design"
        description="Seitenaufbau, Schrift und Fußzeile mit einem Klick. Farben, Logo und Texte bleiben, wie sie sind."
      >
        <div
          role="radiogroup"
          aria-label="Design-Variante"
          className="grid grid-cols-3 gap-x-2 gap-y-3"
        >
          {(Object.keys(TEMPLATE_PRESETS) as TemplatePreset[]).map((key) => {
            const p = TEMPLATE_PRESETS[key];
            const active = presetOf(t) === key;
            return (
              <Tooltip key={key}>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => applyStyle(p.style)}
                    className="group flex min-w-0 flex-col items-center gap-1.5 rounded-lg p-1 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span
                      className={cn(
                        "relative block w-16 rounded-md shadow-sm transition-shadow group-hover:shadow-md",
                        active
                          ? "ring-2 ring-ring ring-offset-2 ring-offset-background"
                          : "ring-1 ring-border",
                      )}
                    >
                      <TemplateThumb preset={key} color={t.primaryColor} />
                      {active && (
                        <span className="absolute -top-1.5 -right-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                          <Check className="size-2.5" aria-hidden />
                        </span>
                      )}
                    </span>
                    <span
                      className={cn(
                        "w-full truncate text-center text-xs leading-tight",
                        active
                          ? "font-medium text-foreground"
                          : "text-muted-foreground",
                      )}
                    >
                      {p.label}
                    </span>
                  </button>
                </TooltipTrigger>
                <TooltipContent side="bottom">{p.hint}</TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      </PanelSection>

      <PanelSection
        title="Logo"
        description="Wird im Briefkopf platziert. Ohne Logo erscheint der Firmenname als Wortmarke."
      >
        <LogoDropzone value={t.logoUrl} onChange={(v) => set("logoUrl", v)} />
        <div className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-4 pt-1">
          <Label className="text-xs text-muted-foreground">Position</Label>
          <ToggleGroup
            aria-label="Position des Logos"
            type="single"
            variant="outline"
            size="sm"
            value={t.logoPosition}
            onValueChange={(v) =>
              v && set("logoPosition", v as TemplateConfig["logoPosition"])
            }
            className="w-full"
          >
            <ToggleGroupItem value="LEFT" className="flex-1" aria-label="Links">
              <AlignLeft /> Links
            </ToggleGroupItem>
            <ToggleGroupItem
              value="CENTER"
              className="flex-1"
              aria-label="Mitte"
            >
              <AlignCenter /> Mitte
            </ToggleGroupItem>
            <ToggleGroupItem
              value="RIGHT"
              className="flex-1"
              aria-label="Rechts"
            >
              <AlignRight /> Rechts
            </ToggleGroupItem>
          </ToggleGroup>
          <Label className="text-xs text-muted-foreground">Breite</Label>
          <div className="flex items-center gap-3">
            <Slider
              min={15}
              max={90}
              step={1}
              value={[t.logoWidth]}
              onValueChange={([v]) => set("logoWidth", v)}
              aria-label="Logobreite"
            />
            <span className="num w-12 shrink-0 text-right text-sm">
              {t.logoWidth} mm
            </span>
          </div>
        </div>
      </PanelSection>

      <PanelSection
        title="Farben"
        description="Primärfarbe für Kopf, Titel und Linien. Akzentfarbe für den Gesamtbetrag, in jeder Variante."
      >
        <div className="grid grid-cols-4 gap-2">
          {COLOR_PRESETS.map((p) => {
            const active =
              p.primary === t.primaryColor && p.accent === t.secondaryColor;
            return (
              <button
                key={p.name}
                type="button"
                title={p.name}
                onClick={() => {
                  set("primaryColor", p.primary);
                  set("secondaryColor", p.accent);
                }}
                className={cn(
                  "group relative flex h-10 overflow-hidden rounded-lg border ring-offset-2 ring-offset-background transition-shadow",
                  active
                    ? "ring-2 ring-ring"
                    : "hover:ring-2 hover:ring-border",
                )}
                aria-label={`Farbschema ${p.name}`}
                aria-pressed={active}
              >
                <span className="flex-[2]" style={{ background: p.primary }} />
                <span className="flex-1" style={{ background: p.accent }} />
                {active && (
                  <Check className="absolute top-1/2 left-1/3 size-4 -translate-x-1/2 -translate-y-1/2 text-white" />
                )}
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-3 pt-1">
          <ColorInput
            label="Primärfarbe"
            usage="Titel"
            value={t.primaryColor}
            onChange={(v) => set("primaryColor", v)}
          />
          <ColorInput
            label="Akzentfarbe"
            usage="Gesamtbetrag"
            darkened
            value={t.secondaryColor}
            onChange={(v) => set("secondaryColor", v)}
          />
        </div>
      </PanelSection>

      <PanelSection
        title="Schriftart"
        description="Gilt nur für das Dokument auf dem DIN-A4-Blatt, in Vorschau und PDF."
      >
        <RadioGroup
          value={t.fontFamily}
          onValueChange={(v) =>
            set("fontFamily", v as TemplateConfig["fontFamily"])
          }
          className="grid-cols-2 gap-2"
        >
          {FONT_OPTIONS.map((f) => (
            <Label
              key={f.value}
              className={cn(
                "flex cursor-pointer flex-col items-start gap-1 rounded-lg border p-3 font-normal transition-colors hover:bg-accent/60",
                t.fontFamily === f.value && "border-ring bg-accent/60",
              )}
            >
              <RadioGroupItem value={f.value} className="sr-only" />
              <span
                className="text-2xl leading-none"
                style={{ fontFamily: FONT_STACKS[f.value] }}
              >
                Aa
              </span>
              <span className="text-sm font-medium">{f.label}</span>
              <span className="text-xs text-muted-foreground">{f.hint}</span>
            </Label>
          ))}
        </RadioGroup>
      </PanelSection>
    </>
  );
}

/* ───────────────────────── Tab 2 – Layout & Elemente ───────────────────────── */

export function LayoutPanel({ config: t, set, english = false, legalForm }: PanelProps & { english?: boolean; legalForm?: string | null }) {
  // Sprache der Textbausteine; Englisch nur mit „Dokumente auch auf Englisch“
  const [lang, setLang] = useState<DocLang>("DE");
  return (
    <>
      <PanelSection
        title="Briefbogen (DIN 5008)"
        description="Anschriftfeld nach Form B für Fensterumschläge DL / C5/6."
      >
        <SwitchRow
          label="Absenderzeile im Anschriftfeld"
          description="Kleine Rücksendeangabe über der Empfängeradresse"
          checked={t.showSenderLine}
          onCheckedChange={(v) => set("showSenderLine", v)}
        />
        <SwitchRow
          label="Falz- und Lochmarken"
          description="Markierungen bei 105 / 148,5 / 210 mm am linken Rand"
          checked={t.showFoldMarks}
          onCheckedChange={(v) => set("showFoldMarks", v)}
        />
        {t.layout === "HORIZON" && (
          <SwitchRow
            label="SEPA-GiroCode auf Rechnungen"
            description="QR-Code für die Überweisung per Banking-App, neben der Anschrift. Braucht IBAN und Betrag."
            checked={t.showGiroCode}
            onCheckedChange={(v) => set("showGiroCode", v)}
          />
        )}
      </PanelSection>

      <PanelSection
        title="Informationsblock"
        description="Rechnungsnummer, Datum und weitere Angaben."
      >
        <RadioGroup
          value={t.infoBlockPosition}
          onValueChange={(v) =>
            set("infoBlockPosition", v as TemplateConfig["infoBlockPosition"])
          }
          className="grid-cols-2 gap-2"
        >
          {[
            {
              value: "RIGHT",
              label: "Rechts neben Anschrift",
              hint: "DIN 5008 Standard",
              icon: PanelRight,
            },
            {
              value: "BELOW",
              label: "Zeile unter Anschrift",
              hint: "Kompakt, modern",
              icon: PanelTop,
            },
          ].map((o) => (
            <Label
              key={o.value}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-lg border p-3 font-normal transition-colors hover:bg-accent/60",
                t.infoBlockPosition === o.value && "border-ring bg-accent/60",
              )}
            >
              <RadioGroupItem value={o.value} className="sr-only" />
              <o.icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              <span className="flex flex-col gap-0.5">
                <span className="text-sm font-medium">{o.label}</span>
                <span className="text-xs text-muted-foreground">{o.hint}</span>
              </span>
            </Label>
          ))}
        </RadioGroup>
        <div className="divide-y rounded-lg border px-3">
          <SwitchRow
            label="Rechnungsnummer & Datum"
            description="Pflichtangabe nach § 14 UStG"
            checked
            disabled
          />
          <SwitchRow
            label="Kundennummer"
            checked={t.infoShowCustomerNumber}
            onCheckedChange={(v) => set("infoShowCustomerNumber", v)}
          />
          <SwitchRow
            label="Leistungsdatum / -zeitraum"
            description="Pflicht, sofern nicht im Text genannt"
            checked={t.infoShowServiceDate}
            onCheckedChange={(v) => set("infoShowServiceDate", v)}
          />
          <SwitchRow
            label="Fälligkeit / Gültigkeit"
            checked={t.infoShowDueDate}
            onCheckedChange={(v) => set("infoShowDueDate", v)}
          />
          <SwitchRow
            label="Ansprechpartner"
            checked={t.infoShowContact}
            onCheckedChange={(v) => set("infoShowContact", v)}
          />
        </div>
      </PanelSection>

      <PanelSection
        title="Textbausteine"
        description="Standardtexte vor und nach der Positionstabelle – im Dokument jederzeit anpassbar."
      >
        {english && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">{lang === "EN" ? "Leer = eingebauter englischer Text" : "Für Dokumente auf Deutsch"}</span>
            <LanguageSwitch value={lang} onChange={setLang} missingEn={!t.invoiceIntroTextEn && !t.invoiceClosingTextEn && !t.quoteIntroTextEn && !t.quoteClosingTextEn} />
          </div>
        )}
        <Tabs defaultValue="invoice">
          <TabsList className="h-8">
            <TabsTrigger value="invoice" className="text-xs">
              Rechnung
            </TabsTrigger>
            <TabsTrigger value="quote" className="text-xs">
              Angebot
            </TabsTrigger>
          </TabsList>
          {(["invoice", "quote"] as const).map((kind) => (
            <TabsContent key={kind} value={kind} className="space-y-3 pt-2">
              {(["intro", "closing"] as const).map((part) => {
                const key = `${kind}${part === "intro" ? "Intro" : "Closing"}Text` as "invoiceIntroText";
                const label = part === "intro" ? "Einleitung" : "Schlusstext";
                return lang === "EN" ? (
                  <div key={part} className="space-y-1.5">
                    <GermanReference>{t[key]}</GermanReference>
                    <TextBlock
                      label={`${label} (englisch)`}
                      value={t[`${key}En` as "invoiceIntroTextEn"]}
                      placeholder={templateText({}, part, kind === "invoice", "EN", legalForm)}
                      onChange={(v) => set(`${key}En` as "invoiceIntroTextEn", v)}
                    />
                  </div>
                ) : (
                  <TextBlock key={part} label={label} value={t[key]} onChange={(v) => set(key, v)} />
                );
              })}
            </TabsContent>
          ))}
        </Tabs>
      </PanelSection>
    </>
  );
}

function TextBlock({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  value: string | null;
  placeholder?: string;
  onChange: (v: string | null) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">{label}</Label>
      <Textarea
        id={id}
        rows={3}
        value={value ?? ""}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value || null)}
        className="resize-y text-sm"
      />
    </div>
  );
}

/* ───────────────────────── Tab 3 – Positionstabelle ───────────────────────── */

export function TablePanel({ config: t, set }: PanelProps) {
  const toggles: {
    key: keyof TemplateConfig;
    label: string;
    description?: string;
  }[] = [
    { key: "showPositionNumber", label: "Positionsnummer" },
    {
      key: "showArticleNumber",
      label: "Artikelnummer",
      description: "BT-155 in der XRechnung",
    },
    {
      key: "showItemDescription",
      label: "Positionsbeschreibung",
      description: "Zweite Zeile unter dem Artikelnamen",
    },
    {
      key: "showUnit",
      label: "Einheit",
      description: "z. B. Std., Stk., Pausch.",
    },
    { key: "showUnitPrice", label: "Einzelpreis" },
    { key: "showDiscount", label: "Rabatt in %" },
    {
      key: "showTaxRate",
      label: "Steuersatz",
      description: "Bei Kleinunternehmern automatisch ausgeblendet",
    },
  ];
  return (
    <>
      <PanelSection
        title="Tabellenabstände"
        description="Kompakt bringt mehr Positionen auf eine Seite."
      >
        <ToggleGroup
          aria-label="Stil der Tabelle"
          type="single"
          variant="outline"
          size="sm"
          value={t.tableDensity}
          onValueChange={(v) =>
            v && set("tableDensity", v as TemplateConfig["tableDensity"])
          }
          className="w-full"
        >
          <ToggleGroupItem value="COMFORTABLE" className="flex-1">
            <Rows2 /> Luftig
          </ToggleGroupItem>
          <ToggleGroupItem value="COMPACT" className="flex-1">
            <Rows4 /> Kompakt
          </ToggleGroupItem>
        </ToggleGroup>
      </PanelSection>
      <PanelSection
        title="Spalten"
        description="Bezeichnung, Menge und Gesamtbetrag sind immer sichtbar."
      >
        <div className="divide-y rounded-lg border px-3">
          {toggles.map((tg) => (
            <SwitchRow
              key={tg.key}
              label={tg.label}
              description={tg.description}
              checked={t[tg.key] as boolean}
              onCheckedChange={(v) => set(tg.key, v as never)}
            />
          ))}
        </div>
      </PanelSection>
    </>
  );
}

/* ───────────────────────── Tab 4 – Fußzeile ───────────────────────── */

const COLUMN_HINTS_3 = [
  "Adresse & Kontakt",
  "Bankverbindung",
  "Steuerdaten & Geschäftsführung",
];
const COLUMN_HINTS_4 = [
  "Adresse",
  "Kontakt",
  "Bankverbindung",
  "Steuerdaten & Geschäftsführung",
];

const EDITORIAL_HINTS = [
  "Name, Telefon · Finanzamt, Steuernr.",
  "Straße, E-Mail · Bank, BIC",
  "PLZ Ort · IBAN",
];

export function FooterPanel({
  config: t,
  set,
  company,
}: PanelProps & { company: CompanySettingsData | null }) {
  const footerId = useId();
  const editorial = t.layout === "CLASSIC" && t.footerStyle === "EDITORIAL";
  const hints = editorial
    ? EDITORIAL_HINTS
    : t.footerColumnCount === 3
      ? COLUMN_HINTS_3
      : COLUMN_HINTS_4;
  const ed = editorialFooter(t, company);
  const auto = editorial
    ? ed.main.map((m, i) => [...m, ...ed.sub[i]].join("\n"))
    : autoFooterColumns(company, t.footerColumnCount);
  const keys = [
    "footerColumn1",
    "footerColumn2",
    "footerColumn3",
    "footerColumn4",
  ] as const;

  const convertToManual = () => {
    // Editorial: je Spalte zwei Zeilen dunkel, der Rest grau – Freitext genauso aufgebaut
    const auto3 = editorial
      ? editorialFooter({ ...t, footerAutoFill: true }, company)
      : null;
    const texts = auto3
      ? auto3.main.map((m, i) =>
          [
            ...m.slice(0, 2),
            ...(m.length < 2 ? [""] : []),
            ...auto3.sub[i],
          ].join("\n"),
        )
      : autoFooterColumns(company, t.footerColumnCount);
    texts.forEach((text, i) => set(keys[i], text));
    set("footerAutoFill", false);
  };

  return (
    <>
      <PanelSection
        title="Stil"
        description="Gilt für Angebote und Rechnungen mit diesem Layout, in Vorschau und PDF."
      >
        {t.layout !== "CLASSIC" ? (
          <p className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
            {`Das Design „${TEMPLATE_PRESETS[presetOf(t)].label}“ gestaltet die Fußzeile selbst. Die Spalten darunter bestimmst du wie gewohnt.`}
          </p>
        ) : (
          <RadioGroup
            value={t.footerStyle}
            onValueChange={(v) =>
              set("footerStyle", v as TemplateConfig["footerStyle"])
            }
            className="grid grid-cols-2 gap-2"
          >
            {(
              [
                [
                  "COLUMNS",
                  "Spalten",
                  "Linie über die volle Breite, 3 oder 4 Spalten",
                ],
                [
                  "EDITORIAL",
                  "Editorial Mono",
                  "Akzentbalken, Mono-Raster, Steuer- und Bankdaten in Grau",
                ],
              ] as const
            ).map(([value, label, hint]) => (
              <label
                key={value}
                className={cn(
                  "flex cursor-pointer flex-col gap-1 rounded-lg border p-3 text-left hover:bg-accent/60",
                  t.footerStyle === value && "border-ring bg-accent/60",
                )}
              >
                <span className="flex items-center gap-2 text-sm font-medium">
                  <RadioGroupItem value={value} /> {label}
                </span>
                <span className="text-xs text-muted-foreground">{hint}</span>
              </label>
            ))}
          </RadioGroup>
        )}
      </PanelSection>

      <>
        <PanelSection title="Aufbau">
          {!editorial && t.layout === "CLASSIC" && (
            <div className="flex items-center justify-between gap-4">
              <Label className="text-sm font-medium">Anzahl Spalten</Label>
              <ToggleGroup
                aria-label="Anzahl Spalten"
                type="single"
                variant="outline"
                size="sm"
                value={String(t.footerColumnCount)}
                onValueChange={(v) =>
                  v && set("footerColumnCount", Number(v) as 3 | 4)
                }
              >
                <ToggleGroupItem value="3" className="num px-4">
                  3
                </ToggleGroupItem>
                <ToggleGroupItem value="4" className="num px-4">
                  4
                </ToggleGroupItem>
              </ToggleGroup>
            </div>
          )}
          <SwitchRow
            label="Automatisch aus Firmeneinstellungen"
            description="Änderungen an Firmendaten erscheinen sofort in allen Dokumenten"
            checked={t.footerAutoFill}
            onCheckedChange={(v) => set("footerAutoFill", v)}
          />
        </PanelSection>

        <PanelSection
          title="Inhalt"
          description={
            t.footerAutoFill
              ? "Pflichtangaben nach § 14 UStG und § 35a GmbHG werden automatisch zusammengestellt."
              : editorial
                ? "Freitext je Spalte, eine Angabe pro Zeile. Zeile 1 und 2 stehen dunkel, ab Zeile 3 grau (Steuer- und Bankdaten)."
                : "Freitext je Spalte, eine Angabe pro Zeile. Die erste Zeile wird hervorgehoben."
          }
        >
          {t.footerAutoFill ? (
            <>
              <div className="space-y-2">
                {auto.map((text, i) => (
                  <div key={i} className="rounded-lg border bg-muted/40 p-3">
                    <p className="mb-1 text-xs font-medium text-muted-foreground">
                      Spalte {i + 1} · {hints[i]}
                    </p>
                    <p className="text-xs whitespace-pre-line">{text || "—"}</p>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={convertToManual}
                >
                  <Wand2 /> Als Freitext bearbeiten
                </Button>
                <Button type="button" variant="outline" size="sm" asChild>
                  <Link href="/einstellungen">
                    Firmendaten ändern <ArrowUpRight />
                  </Link>
                </Button>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              {keys
                .slice(
                  0,
                  editorial || t.layout !== "CLASSIC" ? 3 : t.footerColumnCount,
                )
                .map((key, i) => (
                  <div key={key} className="space-y-1.5">
                    <Label htmlFor={`${footerId}-${key}`} className="text-xs text-muted-foreground">
                      Spalte {i + 1} · {hints[i]}
                    </Label>
                    <Textarea
                      id={`${footerId}-${key}`}
                      rows={4}
                      value={t[key] ?? ""}
                      onChange={(e) => set(key, e.target.value || null)}
                      className="resize-y text-xs leading-relaxed"
                    />
                  </div>
                ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={convertToManual}
              >
                <Wand2 /> Aus Firmeneinstellungen neu befüllen
              </Button>
            </div>
          )}
        </PanelSection>
      </>
    </>
  );
}

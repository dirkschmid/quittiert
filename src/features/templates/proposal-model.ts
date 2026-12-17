import { allSections, newSection, sectionKind, splitRemark, type DocumentStructure, type QuoteSection, type SectionKind } from "@/features/documents/structure";
import type { CalcResult } from "@/lib/calc";
import { planLines } from "@/features/documents/payment-plan";
import { docDate, docEur, docNumber, docTexts, type DocLang } from "@/lib/doc-i18n";
import type { RenderItem } from "./render-model";

/**
 * Leistungsangebot (mehrteilige Angebote): Übersicht der Teile, je Teil eine Seite mit Abschnitten,
 * Kostenübersicht, Anmerkungen und „Nicht enthalten“ – nach dem Vorbild der Angebote aus dem Claude-Chat.
 * Vorschau (document-preview.tsx) und PDF (pdf-document.tsx) zeichnen beide aus diesem Modell.
 */

export type ProposalLine = {
  /** Datum bei Tagessätzen („Mi, 27.01.2027“), sonst null */
  day: string | null;
  text: string;
  detail: string | null;
  /** „6 h“, „5 bis 7 h“ oder bei Tagessätzen der Betrag */
  value: string;
  estimate: boolean;
};

export type ProposalSection = {
  key: string;
  title: string;
  /** rechts neben der Überschrift: „Stundenkontingent · 80 €/h · Okt. 2026 bis Jan. 2027“ */
  meta: string;
  description: string | null;
  dayLayout: boolean;
  lines: ProposalLine[];
  /** Fußzeile: [„35 h à 80 €“, „EUR 2.800,00“] */
  footer: [string, string];
  estimate: boolean;
  /** Wie der Abschnitt zählt: fest, richtwert, option oder wiederkehrend (laufende Kosten) */
  kind: SectionKind;
  /** Richtwert: wovon der Betrag abhängt („Verbindlich nach Abschluss des Konzepts 2026“) */
  condition: string | null;
  result: string | null;
  notes: string[];
};

export type ProposalPart = { key: string; title: string; description: string | null; sections: ProposalSection[] };

export type ProposalModel = {
  /** „ANGEBOT: EM-A-20261020-0001 / 20. OKTOBER 2026“ */
  heading: string;
  validUntil: string | null;
  subject: string | null;
  /** Kopfzeile ab Seite 2 */
  runningHeader: string;
  overview: { key: string; title: string; summary: string | null; period: string | null; amount: string | null; estimate: string | null; optional: string | null }[];
  totals: { label: string; value: string; strong?: boolean }[];
  /** Positionen ohne Abschnitt */
  general: ProposalSection | null;
  parts: ProposalPart[];
  costs: {
    rows: { label: string; billing: string; amount: string }[];
    extra: { label: string; billing: string; amount: string }[];
    /** „Summe der Richtwerte“ über alle Richtwert-Abschnitte (nur bei mehr als einem) */
    extraTotal: { label: string; amount: string } | null;
    options: { label: string; billing: string; amount: string }[];
    recurring: { label: string; billing: string; amount: string }[];
    notes: string[];
  };
  remarks: { title: string; text: string }[];
  notIncluded: { intro: string; items: string[] } | null;
};

/** „EUR 1.190,00“ (deutsch) – innerhalb von buildProposal sprachabhängig überdeckt */
export const eur = (v: number) => docEur("DE", v);
const r2 = (v: number) => Math.round(v * 100) / 100;
const DAY_PREFIX = /^(.{0,20}?\d{1,2}\.\d{1,2}\.(?:\d{2,4})?):\s*(.+)$/;

type Input = {
  number: string;
  issueDate: string;
  validUntil: string;
  subject: string;
  smallBusiness: boolean;
  items: RenderItem[];
  calc: CalcResult;
  structure: DocumentStructure;
  lang?: DocLang;
};

export function buildProposal(doc: Input): ProposalModel {
  const { items, calc, structure } = doc;
  // Sprachabhängige Formate – überdecken die deutschen Helfer oben
  const lang: DocLang = doc.lang ?? "DE";
  const T = docTexts(lang);
  const num = (v: number, max = 2) => docNumber(lang, v, max);
  const eur = (v: number) => docEur(lang, v);
  const eurRange = (a: number, b: number) => (Math.abs(a - b) < 0.005 ? eur(a) : `${eur(a)} ${T.from} ${docEur(lang, b).slice(4)}`);
  const rate = (v: number) => `${num(v)} €`;
  const qtyUnit = (code: string, n: number) => (code === "HUR" ? "h" : code === "DAY" ? T.days(n) : code === "MON" ? (lang === "EN" ? "mo." : "Mon.") : code === "LS" ? (lang === "EN" ? "flat" : "psch.") : "");
  const longDate = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    return y ? (lang === "EN" ? `${d} ${T.months[m - 1]} ${y}` : `${d}. ${T.months[m - 1]} ${y}`) : "";
  };
  const span = (i: number): [number, number] => {
    const it = items[i];
    const line = calc.lines[i];
    const max = it.quantityMax && it.quantityMax > it.quantity ? r2(it.quantityMax * it.unitPrice * (1 - (it.discountPercent || 0) / 100)) : line.net;
    return [line.net, max];
  };

  const buildSection = (sec: QuoteSection, idx: number[]): ProposalSection & { net: number; min: number; max: number; total: number } => {
    const its = idx.map((i) => items[i]);
    const units = new Set(its.map((it) => it.unitCode));
    const prices = new Set(its.map((it) => it.unitPrice));
    const kind = sectionKind(sec);
    // Optionen und wiederkehrende Beträge sind keine Richtwerte, ihre Positionen zählen nur nicht zur Summe
    const estimate = kind === "richtwert" || (kind === "fest" && its.length > 0 && its.every((it) => it.estimate));
    const cycleText = sec.cycle === "MONTH" ? T.perMonth : sec.cycle === "YEAR" ? T.perYear : "";
    const mode = sec.mode || (its.length > 0 && units.size === 1 && units.has("DAY") ? "days" : "hours");
    const unitRate = prices.size === 1 ? [...prices][0] : null;
    const allHours = units.size === 1 && units.has("HUR");
    const dayLayout = mode === "days" && its.some((it) => DAY_PREFIX.test(it.title));

    const base = mode === "days" ? T.dayRate : mode === "flat" ? T.flatRate : T.hourlyContingent;
    const label = kind === "option" ? `${T.option} · ${base}` : estimate ? T.estimate : base;
    const rateText = unitRate !== null && mode !== "flat" ? (allHours ? `${rate(unitRate)}/h` : rate(unitRate)) : null;
    const meta = [label, rateText, cycleText || null, sec.period.trim() || null].filter(Boolean).join(" · ");

    let net = 0;
    let min = 0;
    let max = 0;
    let hMin = 0;
    let hMax = 0;
    const lines: ProposalLine[] = idx.map((i) => {
      const it = items[i];
      const [a, b0] = span(i);
      // Richtwert-Pauschale mit Betragsspanne: die Position trägt die Untergrenze, der Abschnitt die Obergrenze
      const b = sec.amountMax && it.unitCode === "LS" && idx.length === 1 && sec.amountMax > a ? r2(sec.amountMax) : b0;
      if (it.estimate) {
        min += a;
        max += b;
      } else net += calc.lines[i].net;
      const top = it.quantityMax && it.quantityMax > it.quantity ? it.quantityMax : it.quantity;
      hMin += it.quantity;
      hMax += top;
      const m = dayLayout ? it.title.match(DAY_PREFIX) : null;
      const unit = qtyUnit(it.unitCode, top);
      const qty = top !== it.quantity ? `${num(it.quantity)} ${T.from} ${num(top)}` : num(it.quantity);
      return {
        day: m ? m[1] : null,
        text: m ? m[2] : it.title || "—",
        detail: it.description.trim() || null,
        // Tagessätze und Pauschal-Positionen mit Betrag, sonst die Menge („6 h“)
        value:
          dayLayout || it.unitCode === "LS" || sec.cycle
            ? `${it.estimate ? (kind === "richtwert" ? eurRange(a, b) : eur(a)) : eur(calc.lines[i].net)}${cycleText ? ` ${cycleText}` : ""}`
            : `${qty}${unit ? ` ${unit}` : ""}`,
        estimate: !!it.estimate,
      };
    });

    const total = r2(net + min);
    let footer: [string, string];
    if (kind === "option" || kind === "recurring") footer = [sec.sumLabel.trim() || (cycleText ? `${T.flatRate} ${cycleText}` : T.sum), eur(total)];
    else if (estimate) {
      const hours = allHours ? `${num(hMin)} ${T.from} ${num(hMax)} h${unitRate !== null ? ` à ${rate(unitRate)}` : ""}` : "";
      footer = [sec.sumLabel.trim() || `${T.estimate}${hours ? ` ${hours}` : ""}`, eurRange(r2(min + net), r2(max + net))];
    } else if (mode === "flat") footer = [sec.sumLabel.trim() || (allHours ? `${T.flatRate} (${lang === "EN" ? "approx." : "ca."} ${num(hMin)} h)` : T.flatRate), eur(r2(net))];
    else if (mode === "hours" && allHours && unitRate !== null) footer = [`${num(hMin)} h à ${rate(unitRate)}`, eur(r2(net))];
    else footer = [T.sum, eur(r2(net))];

    return {
      key: sec.key,
      title: sec.title,
      meta,
      description: sec.description.trim() || null,
      dayLayout,
      lines,
      footer,
      estimate,
      kind,
      condition: sec.condition.trim() || null,
      result: sec.result.trim() || null,
      notes: sec.notes.map((n) => n.trim()).filter(Boolean),
      net: r2(net),
      // Optionen und wiederkehrende Beträge zählen weder zur Summe noch zu den Richtwerten
      min: kind === "option" || kind === "recurring" ? 0 : r2(min),
      max: kind === "option" || kind === "recurring" ? 0 : r2(max),
      total,
    };
  };

  const known = new Set(allSections(structure).map((s) => s.section.key));
  const indicesOf = (key: string) => items.map((it, i) => (it.section === key ? i : -1)).filter((i) => i >= 0);
  const generalIdx = items.map((it, i) => (!it.section || !known.has(it.section) ? i : -1)).filter((i) => i >= 0);
  const general = generalIdx.length
    ? buildSection({ ...newSection(""), title: T.moreServices }, generalIdx)
    : null;

  const parts = structure.parts.map((p) => {
    const sections = p.sections.map((s) => buildSection(s, indicesOf(s.key)));
    return { part: p, sections };
  });

  const allBuilt = [...(general ? [{ part: null, sec: general }] : []), ...parts.flatMap(({ part, sections }) => sections.map((sec) => ({ part, sec })))];
  // Ohne verbindliche Beträge (nur Richtwerte, Optionen, laufende Kosten) entfällt die Gesamtsumme von 0 €
  const noFixed = calc.net === 0 && allBuilt.some(({ sec }) => sec.kind !== "fest");
  const totals: ProposalModel["totals"] = noFixed
    ? []
    : doc.smallBusiness
    ? [{ label: T.grandTotal, value: eur(calc.net), strong: true }]
    : [
        { label: T.netTotal, value: eur(calc.net) },
        ...calc.taxes.filter((t) => t.rate > 0).map((t) => ({ label: `${lang === "EN" ? "plus VAT" : "zzgl. USt"} ${num(t.rate)} %`, value: eur(t.tax) })),
        { label: T.grandTotal, value: eur(calc.gross), strong: true },
      ];

  const titleOf = (sec: { key: string; title: string }) => costTitleOf(sec.key) || [sec.key, sec.title].filter(Boolean).join("  ");
  const costTitleOf = (key: string) => allSections(structure).find((s) => s.section.key === key)?.section.costTitle.trim() ?? "";
  const cycleOf = (key: string) => allSections(structure).find((s) => s.section.key === key)?.section.cycle ?? "";
  const cycleAmount = (sec: { key: string; total: number }) => `${eur(sec.total)}${cycleOf(sec.key) === "MONTH" ? ` ${T.perMonth}` : cycleOf(sec.key) === "YEAR" ? ` ${T.perYear}` : ""}`;
  const extras = allBuilt.filter(({ sec }) => sec.estimate && sec.lines.length).map(({ sec }) => sec);
  const billingOf = (key: string) => allSections(structure).find((s) => s.section.key === key)?.section.billing ?? "";

  return {
    heading: `${T.quote}: ${doc.number} / ${longDate(doc.issueDate)}`.toUpperCase(),
    validUntil: doc.validUntil ? `${T.validUntil} ${docDate(lang, doc.validUntil)}` : null,
    subject: doc.subject.trim() || null,
    runningHeader: `${T.quote} ${doc.number}`.toUpperCase(),
    overview: parts.map(({ part, sections }) => {
      const net = r2(sections.reduce((s, x) => s + (x.estimate ? 0 : x.net), 0));
      const min = r2(sections.reduce((s, x) => s + (x.estimate ? x.min + x.net : x.min), 0));
      const max = r2(sections.reduce((s, x) => s + (x.estimate ? x.max + x.net : x.max), 0));
      const optional = sections
        .filter((x) => x.kind === "option" || x.kind === "recurring")
        .map((x) => `${eur(x.total)}${x.meta.includes(T.perMonth) ? ` ${T.perMonth}` : x.meta.includes(T.perYear) ? ` ${T.perYear}` : ""}`)
        .join(" · ");
      return {
        key: part.key,
        title: part.title,
        summary: part.summary.trim() || null,
        period: part.period.trim() || null,
        amount: net > 0 || max === 0 ? eur(net) : null,
        estimate: max > 0 ? `${T.plusEstimate} ${eurRange(min, max)}` : null,
        optional: optional ? `${T.optionalPrefix}: ${optional}` : null,
      };
    }),
    totals,
    general,
    parts: parts.map(({ part, sections }) => ({ key: part.key, title: part.title, description: part.description.trim() || null, sections })),
    costs: {
      rows: allBuilt.filter(({ sec }) => sec.kind === "fest" && !sec.estimate && sec.lines.length).map(({ sec }) => ({ label: titleOf(sec), billing: sec.key ? billingOf(sec.key) : "", amount: eur(sec.net) })),
      extra: allBuilt
        .filter(({ sec }) => sec.estimate && sec.lines.length)
        .map(({ sec }) => ({ label: `${titleOf(sec)} (${T.estimate})`, billing: billingOf(sec.key), amount: eurRange(sec.min + sec.net, sec.max + sec.net) })),
      extraTotal: extras.length > 1 ? { label: T.estimateTotal, amount: eurRange(r2(extras.reduce((s, x) => s + x.min + x.net, 0)), r2(extras.reduce((s, x) => s + x.max + x.net, 0))) } : null,
      options: allBuilt.filter(({ sec }) => sec.kind === "option" && sec.lines.length).map(({ sec }) => ({ label: `${titleOf(sec)} (${T.option})`, billing: billingOf(sec.key), amount: cycleAmount(sec) })),
      recurring: allBuilt.filter(({ sec }) => sec.kind === "recurring" && sec.lines.length).map(({ sec }) => ({ label: titleOf(sec), billing: billingOf(sec.key), amount: cycleAmount(sec) })),
      notes: [
        ...structure.costNotes.map((n) => n.trim()).filter(Boolean),
        // Zahlungsplan unter der Kostentabelle, in einem Satz
        ...(structure.paymentPlan ? [`${T.paymentPlan}: ${planLines(structure.paymentPlan, calc.net, (v) => docEur(lang, v), lang).join("; ")}.`] : []),
      ],
    },
    remarks: structure.conditions.map((c) => c.trim()).filter(Boolean).map(splitRemark),
    notIncluded: structure.notIncluded.some((x) => x.trim()) ? { intro: structure.notIncludedIntro.trim(), items: structure.notIncluded.map((x) => x.trim()).filter(Boolean) } : null,
  };
}

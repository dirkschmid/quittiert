import { Fragment } from "react";
import { richText } from "@/features/documents/structure";
import { FONT_STACKS } from "./fonts";
import { docTexts } from "@/lib/doc-i18n";
import type { ProposalSection } from "./proposal-model";
import type { RenderModel } from "./render-model";
import type { TemplateConfig } from "./types";

/**
 * Leistungsangebot in der HTML-Vorschau: Bausteine für die Seitenaufteilung in document-preview.tsx.
 * Gestaltung wie das PDF (pdf-document.tsx → PdfProposal): Mono-Versalien für Überschriften und Beträge,
 * Linien statt Kästen, Hinweise grau.
 */

const INK = "#1f2937";
const MUTED = "#6b7280";
const HAIRLINE = "#e5e7eb";

export type ProposalBlock = { key: string; node: React.ReactNode; breakBefore?: boolean; keepWithNext?: boolean };

export function Rich({ text }: { text: string }) {
  return (
    <>
      {richText(text).map((s, i) =>
        s.bold ? (
          <strong key={i} style={{ fontWeight: 600, color: INK }}>
            {s.text}
          </strong>
        ) : (
          <Fragment key={i}>{s.text}</Fragment>
        ),
      )}
    </>
  );
}

export function proposalBlocks(m: RenderModel, t: TemplateConfig): ProposalBlock[] {
  const T = docTexts(m.language);
  const p = m.proposal;
  if (!p) return [];
  const mono = FONT_STACKS[t.fontFamily];
  const head: React.CSSProperties = { fontFamily: mono, fontWeight: 700, fontSize: "8.5pt", textTransform: "uppercase", letterSpacing: "0.02em", color: INK };
  const rule = `0.25mm solid ${t.primaryColor}`;
  const amount: React.CSSProperties = { fontFamily: mono, fontSize: "8.5pt", whiteSpace: "nowrap", textAlign: "right" };
  const metaStyle: React.CSSProperties = { fontFamily: mono, fontSize: "7.5pt", color: MUTED };
  const blockTitle = (title: string) => <div style={{ ...head, paddingBottom: "2.5mm", borderBottom: rule, marginBottom: "1mm" }}>{title}</div>;

  const blocks: ProposalBlock[] = [];

  // ── Übersicht ──
  blocks.push({
    key: "p-overview",
    node: (
      <div style={{ marginTop: "8mm" }}>
        {blockTitle(T.overview)}
        {p.overview.map((o) => (
          <div key={o.key} style={{ display: "grid", gridTemplateColumns: "12mm minmax(0,1fr) auto", gap: "3mm", padding: "2.2mm 0", borderBottom: `0.2mm solid ${HAIRLINE}` }}>
            <span style={{ fontSize: "9pt" }}>{o.key}</span>
            <div>
              <div style={{ fontSize: "9.5pt", fontWeight: 500 }}>{o.title}</div>
              {o.summary && <div style={{ fontSize: "8pt", color: MUTED }}>{o.summary}</div>}
              {o.period && <div style={metaStyle}>{o.period}</div>}
            </div>
            <div style={{ textAlign: "right" }}>
              {o.amount && <div style={amount}>{o.amount}</div>}
              {o.estimate && <div style={{ ...metaStyle, whiteSpace: "nowrap" }}>{o.estimate}</div>}
              {o.optional && <div style={{ ...metaStyle, whiteSpace: "nowrap" }}>{o.optional}</div>}
            </div>
          </div>
        ))}
        <Totals totals={p.totals} mono={mono} rule={rule} />
      </div>
    ),
  });

  const section = (s: ProposalSection, prefix: string) => {
    const lines = s.lines.map((l, i) => ({
      key: `${prefix}-l${i}`,
      keepWithNext: i === s.lines.length - 1, // letzte Zeile bleibt beim Abschnittsfuß
      node: (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: s.dayLayout ? "38mm minmax(0,1fr) auto" : "minmax(0,1fr) auto",
            gap: "4mm",
            padding: "2mm 0",
            borderTop: i === 0 ? rule : `0.2mm solid ${HAIRLINE}`,
            fontSize: "9pt",
            color: l.estimate ? INK : INK,
          }}
        >
          {s.dayLayout && <span>{l.day}</span>}
          <span>
            {l.text}
            {l.detail && <span style={{ display: "block", fontSize: "8pt", color: MUTED, whiteSpace: "pre-line" }}>{l.detail}</span>}
          </span>
          <span style={amount}>{l.value}</span>
        </div>
      ),
    }));
    return [
      {
        key: `${prefix}-h`,
        keepWithNext: true,
        node: (
          <div style={{ marginTop: "7mm" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: "6mm" }}>
              <div style={head}>
                {s.key && <span style={{ display: "inline-block", minWidth: "10mm" }}>{s.key}</span>}
                {s.title}
              </div>
              <div style={{ ...metaStyle, textAlign: "right" }}>{s.meta}</div>
            </div>
            {s.description && <p style={{ margin: "2.5mm 0 1mm", fontSize: "9.5pt", whiteSpace: "pre-line" }}>{s.description}</p>}
            <div style={{ height: "2mm" }} />
          </div>
        ),
      },
      ...lines,
      {
        key: `${prefix}-f`,
        node: (
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: "4mm", padding: "2mm 0", borderTop: rule, fontFamily: mono, fontWeight: 700, fontSize: "8.5pt" }}>
              <span>{s.footer[0]}</span>
              <span style={{ whiteSpace: "nowrap" }}>{s.footer[1]}</span>
            </div>
            {s.condition && (
              <p style={{ margin: "2mm 0 0", fontSize: "8.5pt", color: INK }}>{s.condition}</p>
            )}
            {s.result && (
              <p style={{ margin: "2.5mm 0 0", fontSize: "9pt" }}>
                <strong style={{ fontWeight: 600 }}>{T.result}:</strong> <Rich text={s.result} />
              </p>
            )}
            {s.notes.map((n, i) => (
              <p key={i} style={{ margin: "2mm 0 0", fontSize: "7.8pt", color: MUTED }}>
                <Rich text={n} />
              </p>
            ))}
          </div>
        ),
      },
    ];
  };

  if (p.general) blocks.push(...section(p.general, "p-g"));

  // ── Teile, je auf eigener Seite ──
  p.parts.forEach((part, pi) => {
    blocks.push({
      key: `p-part-${pi}`,
      breakBefore: true,
      keepWithNext: true,
      node: (
        <div>
          {(part.key || part.title) && (
            <div style={{ ...head, paddingBottom: "2.5mm", borderBottom: rule }}>
              {part.key && <span style={{ display: "inline-block", minWidth: "10mm" }}>{part.key}</span>}
              {part.title}
            </div>
          )}
          {part.description && <p style={{ margin: "4mm 0 0", fontSize: "9.5pt", whiteSpace: "pre-line" }}>{part.description}</p>}
        </div>
      ),
    });
    part.sections.forEach((s, si) => blocks.push(...section(s, `p-${pi}-${si}`)));
  });

  // ── Kostenübersicht ──
  const costTable = (rows: { label: string; billing: string; amount: string }[], first: string) => (
    <>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1.3fr) minmax(0,1fr) 48mm", gap: "4mm", padding: "2mm 0", ...metaStyle }}>
        <span>{first}</span>
        <span>{T.billing}</span>
        <span style={{ textAlign: "right" }}>{T.amount}</span>
      </div>
      {rows.map((r, i) => (
        <div key={i} style={{ display: "grid", gridTemplateColumns: "minmax(0,1.3fr) minmax(0,1fr) 48mm", gap: "4mm", padding: "2mm 0", borderTop: `0.2mm solid ${i === 0 ? t.primaryColor : HAIRLINE}`, fontSize: "9pt" }}>
          <span style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{r.label}</span>
          <span style={{ color: MUTED }}>{r.billing}</span>
          <span style={amount}>{r.amount}</span>
        </div>
      ))}
    </>
  );
  blocks.push({
    key: "p-costs",
    breakBefore: p.parts.length > 0,
    node: (
      <div>
        {blockTitle(T.costOverview)}
        {costTable(p.costs.rows, T.position)}
        <Totals totals={p.totals} mono={mono} rule={rule} />
        {p.costs.extra.length > 0 && (
          <div style={{ marginTop: "3mm" }}>
            {costTable(p.costs.extra, T.additional)}
            {p.costs.extraTotal && (
              <div style={{ display: "flex", justifyContent: "space-between", padding: "2mm 0", borderTop: rule, fontFamily: mono, fontSize: "8.5pt", fontWeight: 700 }}>
                <span>{p.costs.extraTotal.label}</span>
                <span style={{ whiteSpace: "nowrap" }}>{p.costs.extraTotal.amount}</span>
              </div>
            )}
          </div>
        )}
        {p.costs.options.length > 0 && <div style={{ marginTop: "3mm" }}>{costTable(p.costs.options, T.optionsTitle)}</div>}
        {p.costs.recurring.length > 0 && <div style={{ marginTop: "3mm" }}>{costTable(p.costs.recurring, T.recurringCosts)}</div>}
        {p.costs.notes.map((n, i) => (
          <p key={i} style={{ margin: "3mm 0 0", fontSize: "7.8pt", color: MUTED }}>
            <Rich text={n} />
          </p>
        ))}
      </div>
    ),
  });

  if (m.notes.length)
    blocks.push({
      key: "p-taxnotes",
      node: (
        <div>
          {m.notes.map((n) => (
            <p key={n} style={{ margin: "2mm 0 0", fontSize: "7.8pt", color: MUTED }}>
              {n}
            </p>
          ))}
        </div>
      ),
    });

  // ── Anmerkungen ──
  if (p.remarks.length)
    blocks.push({
      key: "p-remarks",
      node: (
        <div style={{ marginTop: "9mm" }}>
          {blockTitle(T.remarks)}
          {p.remarks.map((r, i) => (
            <div key={i} style={{ marginTop: "3.5mm" }}>
              {r.title && <div style={{ ...head, fontSize: "7.5pt" }}>{r.title}</div>}
              <div style={{ fontSize: "9pt", whiteSpace: "pre-line" }}>
                <Rich text={r.text} />
              </div>
            </div>
          ))}
        </div>
      ),
    });

  // ── Nicht enthalten ──
  if (p.notIncluded)
    blocks.push({
      key: "p-not",
      node: (
        <div style={{ marginTop: "9mm" }}>
          {blockTitle(T.notIncluded)}
          {p.notIncluded.intro && <p style={{ margin: "3mm 0 2mm", fontSize: "9pt" }}>{p.notIncluded.intro}</p>}
          {p.notIncluded.items.map((x, i) => (
            <div key={i} style={{ display: "grid", gridTemplateColumns: "4mm minmax(0,1fr)", fontSize: "9pt", padding: "0.6mm 0" }}>
              <span>·</span>
              <span>
                <Rich text={x} />
              </span>
            </div>
          ))}
        </div>
      ),
    });

  return blocks;
}

function Totals({ totals, mono, rule }: { totals: { label: string; value: string; strong?: boolean }[]; mono: string; rule: string }) {
  return (
    <div>
      {totals.map((r, i) => (
        <div
          key={r.label}
          style={{
            display: "flex",
            justifyContent: "space-between",
            padding: "2mm 0",
            borderTop: i === 0 ? rule : undefined,
            borderBottom: r.strong ? `0.6mm solid ${INK}` : undefined,
            fontFamily: mono,
            fontSize: "8.5pt",
            fontWeight: r.strong ? 700 : 400,
            color: r.strong ? INK : MUTED,
            textTransform: r.strong ? "uppercase" : undefined,
          }}
        >
          <span>{r.label}</span>
          <span style={{ whiteSpace: "nowrap" }}>{r.value}</span>
        </div>
      ))}
    </div>
  );
}

/** Kopf des Leistungsangebots: „ANGEBOT: Nr. / Datum“, Gültigkeit, Betreff, Anrede, Einleitung */
export function ProposalOpening({ m, t }: { m: RenderModel; t: TemplateConfig }) {
  const p = m.proposal!;
  const mono = FONT_STACKS[t.fontFamily];
  return (
    <>
      <div style={{ fontFamily: mono, fontWeight: 700, fontSize: "10pt", letterSpacing: "0.02em" }}>{p.heading}</div>
      {p.validUntil && <div style={{ fontFamily: mono, fontSize: "7.5pt", color: MUTED, marginTop: "1mm" }}>{p.validUntil}</div>}
      {p.subject && (
        <h1 data-anchor="subject" style={{ margin: "6mm 0 0", fontSize: "12pt", fontWeight: 500, color: INK }}>
          {p.subject}
        </h1>
      )}
      <p data-anchor="salutation" style={{ margin: "6mm 0 2mm" }}>
        {m.salutation}
      </p>
      {m.intro && (
        <p data-anchor="intro" style={{ margin: 0, whiteSpace: "pre-line" }}>
          {m.intro}
        </p>
      )}
    </>
  );
}

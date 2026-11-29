"use client";

/* eslint-disable @next/next/no-img-element -- Logo kommt aus /api/files oder als Data-URL, next/image bringt hier nichts */
import { Fragment, useCallback, useLayoutEffect, useRef, useState } from "react";
import { FONT_STACKS, templateFontVariables } from "./fonts";
import { docTexts, type DocLang } from "@/lib/doc-i18n";
import type { RenderModel } from "./render-model";
import { tableSpacing, type TemplateConfig } from "./types";
import { EDITORIAL_BAR_MM, EDITORIAL_GAP_MM, EDITORIAL_INK, EDITORIAL_MUTED, EDITORIAL_SUB_GAP_MM, type EditorialFooter } from "./footer";
import { proposalBlocks, ProposalOpening } from "./proposal-blocks";
import { richText } from "@/features/documents/structure";
import { accentText, AKZENT, grossFill, KOPFBAND, LAYOUT_TOTALS_ROW_MM, LEISTE, leisteHeightMm, monogram, NEXT_TOP_MM, qrPath, TABLE_LOOK, tint } from "./layouts";

/**
 * Maßstabsgetreue DIN-A4-Seiten (210 × 297 mm) nach DIN 5008, Form B.
 * Zeichnet ausschließlich das Render-Modell – Inhalte und Seitenumbrüche entsprechen dem PDF:
 * Briefkopf nur auf Seite 1, Tabellenkopf, Fußzeile und Seitenzahl auf jeder Seite.
 * Der Inhalt wird gemessen und blockweise auf Seiten verteilt; nichts läuft unter Kopf- oder Fußbereich.
 * Bewusst ohne Theme-Tokens: Papier ist immer weiß.
 */

const INK = "#1f2937";
const MUTED = "#6b7280";
const HAIRLINE = "#e5e7eb";

/** Inhaltsbeginn: Seite 1 unter Anschrift/Infoblock, Folgeseiten wie im PDF (Seitenrand oben). */

type Block =
  | { key: string; kind: "row"; index: number }
  | { key: string; kind: "opening" | "totals" | "closing" }
  | { key: string; kind: "note" | "extra" | "p"; index: number };
/** Seiten als Listen von Block-Indizes. */
type Layout = number[][];

export function DocumentPreview({
  template: t,
  model: m,
  maxPages,
  pageClassName,
  gap = "6mm",
  onPageCount,
}: {
  template: TemplateConfig;
  model: RenderModel;
  /** Nur die ersten n Seiten zeichnen (z. B. Vorschaubild in der Galerie) */
  maxPages?: number;
  /** Rahmen/Schatten je Blatt */
  pageClassName?: string;
  gap?: string;
  onPageCount?: (pages: number) => void;
}) {
  const infoBelow = t.infoBlockPosition === "BELOW";
  const sp = tableSpacing(t.tableDensity);

  // Mehrteiliges Angebot: eigenes Layout (Übersicht, Teile je Seite, Kostenübersicht, Anmerkungen)
  const pBlocks = m.proposal ? proposalBlocks(m, t) : [];
  const blocks: Block[] = m.proposal
    ? [{ key: "opening", kind: "opening" }, ...pBlocks.map((b, i) => ({ key: b.key, kind: "p" as const, index: i })), { key: "closing", kind: "closing" }]
    : [
    { key: "opening", kind: "opening" },
    ...m.rows.map((_, i) => ({ key: `row-${i}`, kind: "row" as const, index: i })),
    { key: "totals", kind: "totals" },
    ...m.notes.map((_, i) => ({ key: `note-${i}`, kind: "note" as const, index: i })),
    ...m.extras.map((_, i) => ({ key: `extra-${i}`, kind: "extra" as const, index: i })),
    { key: "closing", kind: "closing" },
  ];

  // Vor der ersten Messung (Server, erster Paint) steht alles auf Seite 1 – wie bisher
  const [layout, setLayout] = useState<Layout>(() => [blocks.map((_, i) => i)]);
  const measureRef = useRef<HTMLDivElement>(null);
  const [fontsReady, setFontsReady] = useState(0);

  const paginate = useCallback(() => {
    const root = measureRef.current;
    if (!root) return;
    // Gebrochene Werte (getBoundingClientRect): Unter CSS-zoom wären ganzzahlige offsetHeights je nach Zoom unterschiedlich gerundet.
    // Lineal und Blöcke liegen im selben Zoom, das Verhältnis stimmt also immer.
    const size = (el: Element | null) => el?.getBoundingClientRect().height ?? 0;
    const mm = size(root.querySelector("[data-mm-ruler]")) / 100;
    if (!mm) return;
    const height = (key: string) => size(root.querySelector(`[data-block="${key}"]`));
    const theadHeight = size(root.querySelector("[data-block=thead]"));

    const firstCapacity = (297 - m.firstTopMm - m.footerReserveMm) * mm;
    const nextCapacity = (297 - NEXT_TOP_MM - m.footerReserveMm) * mm;

    const pages: Layout = [[]];
    let used = 0;
    let capacity = firstCapacity;
    let hasRows = false; // Tabellenkopf steht nur auf Seiten mit Positionen
    blocks.forEach((b, i) => {
      const extra = b.kind === "row" && !hasRows ? theadHeight : 0;
      // Überschriften (Teil, Abschnitt) nie allein am Seitenende: die folgende Zeile muss mitpassen
      // … und der Abschnittsabschluss (Ergebnis, Summe) nie allein am Anfang der Folgeseite
      const row = b.kind === "row" ? m.rows[b.index] : null;
      const next = blocks[i + 1];
      const nextRow = next?.kind === "row" ? m.rows[next.index] : null;
      const pb = b.kind === "p" ? pBlocks[b.index] : null;
      const keepWithNext = (row && (row.kind === "part" || row.kind === "section" || (row.kind === "item" && nextRow?.kind === "sectionEnd"))) || pb?.keepWithNext;
      const need = height(b.key) + extra + (keepWithNext && next ? height(next.key) : 0);
      const page = pages[pages.length - 1];
      // Passt nicht mehr (oder Teil beginnt auf neuer Seite) → neue Seite. Ein Block, der allein schon zu groß ist, bleibt auf seiner Seite.
      if (page.length > 0 && (pb?.breakBefore || used + need > capacity + 0.25 * mm)) {
        pages.push([]);
        used = 0;
        capacity = nextCapacity;
        hasRows = false;
      }
      const head = b.kind === "row" && !hasRows ? theadHeight : 0;
      pages[pages.length - 1].push(i);
      used += height(b.key) + head;
      if (b.kind === "row") hasRows = true;
    });

    setLayout((prev) => (JSON.stringify(prev) === JSON.stringify(pages) ? prev : pages));
    // blocks wird aus m abgeleitet; m und t genügen als Auslöser
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m, t, infoBelow]);

  useLayoutEffect(paginate, [paginate, fontsReady]);

  // Sicherheitsnetz: Ragt auf einer Seite trotzdem etwas in den Fußbereich (Rundung, Schrift im
  // verkleinerten Maßstab), wandert der letzte Block auf die nächste Seite. Endet spätestens,
  // wenn jede Seite nur noch einen Block hat.
  const pagesRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const els = pagesRef.current?.querySelectorAll<HTMLElement>(":scope > [data-preview-page] [data-preview-content]");
    if (!els) return;
    const over = [...els].findIndex((c) => c.scrollHeight > c.clientHeight + 1);
    if (over < 0 || over >= layout.length || layout[over].length < 2) return;
    setLayout((prev) => {
      const next = prev.map((pg) => [...pg]);
      const moved = next[over].pop()!;
      if (next[over + 1]) next[over + 1].unshift(moved);
      else next.push([moved]);
      return next;
    });
  }, [layout]);
  useLayoutEffect(() => {
    let alive = true;
    document.fonts?.ready.then(() => alive && setFontsReady((n) => n + 1));
    return () => {
      alive = false;
    };
  }, [t.fontFamily]);
  useLayoutEffect(() => {
    onPageCount?.(layout.length);
  }, [layout.length, onPageCount]);

  const renderBlock = (b: Block) => {
    switch (b.kind) {
      case "p":
        return pBlocks[b.index]?.node ?? null;
      case "opening":
        return (
          <>
            {infoBelow && m.layout === "CLASSIC" && (
              <div
                data-anchor="info"
                style={{
                  display: "grid",
                  gridTemplateColumns: `repeat(${m.info.length}, auto)`,
                  justifyContent: "space-between",
                  gap: "4mm",
                  fontSize: "8pt",
                  borderTop: `0.2mm solid ${HAIRLINE}`,
                  borderBottom: `0.2mm solid ${HAIRLINE}`,
                  padding: "2mm 0",
                  marginBottom: "7mm",
                }}
              >
                {m.info.map(([k, v]) => (
                  <div key={k}>
                    <div style={{ color: MUTED, fontSize: "6.5pt", textTransform: "uppercase", letterSpacing: "0.04em" }}>{k}</div>
                    <div style={{ fontWeight: 500 }}>{v}</div>
                  </div>
                ))}
              </div>
            )}
            {m.proposal ? (
              <ProposalOpening m={m} t={t} />
            ) : (
              <>
                {m.layout === "CLASSIC" && (
                  <div style={{ display: "flex", alignItems: "baseline", gap: "3mm", marginBottom: "5mm" }}>
                    <h1 style={{ margin: 0, fontSize: "15pt", fontWeight: 700, color: t.primaryColor, letterSpacing: "-0.01em" }}>{m.title}</h1>
                    <span style={{ fontSize: "10pt", color: MUTED }}>{m.number}</span>
                  </div>
                )}
                {m.layout === "HORIZON" && (
                  <div style={{ display: "flex", alignItems: "baseline", gap: "3mm", marginBottom: "5mm" }}>
                    <h1 style={{ margin: 0, fontSize: "15pt", fontWeight: 700, color: t.primaryColor, letterSpacing: "-0.01em" }}>{m.title}</h1>
                    <span style={{ fontSize: "10pt", color: MUTED }}>{m.number}</span>
                  </div>
                )}
                {m.layout === "COLOR_HEADER" && <h1 style={{ margin: "0 0 4mm", fontSize: "12pt", fontWeight: 700, color: t.primaryColor }}>{m.titleLine}</h1>}
                {m.layout === "ACCENT_BANNER" && (
                  // Großer Titel, Nummer darunter, kurzer Strich in der Akzentfarbe
                  <div style={{ marginBottom: "6mm" }}>
                    <h1 style={{ margin: 0, fontSize: "18pt", fontWeight: 700, color: INK, letterSpacing: "-0.02em", lineHeight: 1.15 }}>{m.title}</h1>
                    <div style={{ fontSize: "9.5pt", color: MUTED, marginTop: "0.8mm" }}>{m.number}</div>
                    <div style={{ width: `${AKZENT.barWidth}mm`, height: `${AKZENT.barHeight}mm`, background: t.secondaryColor, marginTop: "3mm" }} />
                  </div>
                )}
                {m.subject && (
                  <p data-anchor="subject" style={{ margin: "0 0 4mm", fontWeight: 700 }}>
                    {m.subject}
                  </p>
                )}
                <p data-anchor="salutation" style={{ margin: "0 0 1.5mm" }}>
                  {m.salutation}
                </p>
                {m.intro && (
                  <p data-anchor="intro" style={{ margin: "0 0 5mm", whiteSpace: "pre-line" }}>
                    {m.intro}
                  </p>
                )}
              </>
            )}
          </>
        );
      case "totals":
        if (m.layout !== "CLASSIC") return <LayoutTotals m={m} t={t} totalsTop={sp.totalsTop} />;
        return (
          <div style={{ display: "flex", justifyContent: "flex-end", paddingTop: `${sp.totalsTop}mm` }}>
            <div style={{ width: "72mm", fontSize: "9pt" }}>
              {m.totals.map((r) => (
                <div key={r.label} style={{ display: "flex", justifyContent: "space-between", gap: "3mm", padding: `${sp.totalsY}mm 0`, color: r.muted ? MUTED : INK }}>
                  <span>{r.label}</span>
                  <span style={{ whiteSpace: "nowrap" }}>{r.value}</span>
                </div>
              ))}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginTop: "1.5mm",
                  paddingTop: "2mm",
                  borderTop: `0.6mm solid ${t.secondaryColor}`,
                  fontWeight: 700,
                  fontSize: "10.5pt",
                }}
              >
                <span>{m.grossLabel}</span>
                <span style={{ color: accentText(t) }}>{m.grossValue}</span>
              </div>
              {m.estimate && (
                <div style={{ display: "flex", justifyContent: "space-between", gap: "3mm", marginTop: "2mm", fontSize: "8pt", color: MUTED }}>
                  <span>{m.estimate.label}</span>
                  <span style={{ whiteSpace: "nowrap" }}>{m.estimate.value}</span>
                </div>
              )}
            </div>
          </div>
        );
      case "note":
        return <p style={{ margin: "3mm 0 0", fontSize: "8pt", color: MUTED }}>{m.notes[b.index]}</p>;
      case "extra": {
        const e = m.extras[b.index];
        return (
          <div style={{ marginTop: "5mm" }}>
            <div style={{ fontSize: "7pt", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: t.primaryColor, marginBottom: "1.2mm" }}>{e.title}</div>
            <ul style={{ margin: 0, paddingLeft: "4mm", listStyleType: "disc", fontSize: "8.5pt" }}>
              {e.items.map((x, j) => (
                <li key={j} style={{ margin: "0.6mm 0", whiteSpace: "pre-line" }}>
                  {richText(x).map((r, k) => (r.bold ? <strong key={k} style={{ fontWeight: 600 }}>{r.text}</strong> : <Fragment key={k}>{r.text}</Fragment>))}
                </li>
              ))}
            </ul>
          </div>
        );
      }
      case "closing":
        return (
          <>
            {m.closing && <p style={{ margin: "4mm 0 0", whiteSpace: "pre-line" }}>{m.closing}</p>}
            <p style={{ margin: "3mm 0 0" }}>{m.signoff}</p>
            <p style={{ margin: "1mm 0 0", fontWeight: 500 }}>{m.signature}</p>
          </>
        );
      case "row":
        return null; // Zeilen stehen in Tabellen, siehe renderContent
    }
  };

  const look = TABLE_LOOK[m.layout];
  const colgroup = (
    <colgroup>
      {m.columns.map((col) => (
        <col key={col.key} style={col.width ? { width: `${col.width}mm` } : undefined} />
      ))}
    </colgroup>
  );
  const thead = (
    <thead>
      <tr data-block="thead">
        {m.columns.map((col) => (
          <th
            key={col.key}
            style={{
              textAlign: col.align,
              fontSize: look.upper ? "7pt" : "8pt",
              fontWeight: look.upper && m.layout === "CLASSIC" ? 600 : 700,
              textTransform: look.upper ? "uppercase" : undefined,
              letterSpacing: look.upper ? "0.05em" : undefined,
              color: look.headColor(t),
              padding: look.headTop || look.headFill ? "1.8mm 1.2mm" : "0 1.2mm 1.6mm",
              background: look.headFill ? look.headFill(t) : undefined,
              borderTop: look.headTop ? `${look.headTop(t).w}mm solid ${look.headTop(t).color}` : undefined,
              borderBottom: look.headBottom ? `${look.headBottom(t).w}mm solid ${look.headBottom(t).color}` : undefined,
            }}
          >
            {col.label}
          </th>
        ))}
      </tr>
    </thead>
  );
  const row = (i: number) => {
    const r = m.rows[i];
    if (r.kind !== "item") {
      return (
        <tr key={i} data-block={`row-${i}`} data-anchor="structure">
          <td colSpan={m.columns.length} style={{ padding: 0 }}>
            <GroupRow row={r} template={t} lang={m.language} />
          </td>
        </tr>
      );
    }
    return (
      <tr key={i} data-block={`row-${i}`} data-anchor={`item-${r.source}`} style={{ verticalAlign: "top" }}>
        {m.columns.map((col) => (
          <td
            key={col.key}
            style={{
              textAlign: col.align,
              padding: `${sp.rowY + look.rowPad}mm 1.2mm`,
              borderBottom: look.rowLines ? `0.2mm solid ${HAIRLINE}` : undefined,
              fontSize: "9pt",
              color: col.key === "pos" || col.key === "art" || (r.estimate && col.key !== "title") ? MUTED : INK,
              whiteSpace: col.key === "title" ? "normal" : "nowrap",
            }}
          >
            {col.key === "title" ? (
              <>
                <div style={{ fontWeight: look.boldTitle ? 600 : 500 }}>
                  {r.title}
                  {r.estimate && <EstimateTag lang={m.language} />}
                </div>
                {r.description && <div style={{ color: MUTED, fontSize: "8pt", marginTop: `${sp.descriptionGap}mm`, whiteSpace: "pre-line" }}>{r.description}</div>}
              </>
            ) : (
              r.cells[col.key]
            )}
          </td>
        ))}
      </tr>
    );
  };
  const table = (rows: number[]) => (
    <table style={{ width: "100%", borderCollapse: "collapse", tableLayout: "fixed" }}>
      {colgroup}
      {thead}
      <tbody>{rows.map(row)}</tbody>
    </table>
  );

  /** Blöcke einer Seite; aufeinanderfolgende Positionen bilden eine Tabelle mit eigenem Kopf. */
  const renderContent = (indices: number[]) => {
    const out: React.ReactNode[] = [];
    let rows: number[] = [];
    const flush = () => {
      if (rows.length) out.push(<Fragment key={`table-${rows[0]}`}>{table(rows)}</Fragment>);
      rows = [];
    };
    for (const i of indices) {
      const b = blocks[i];
      if (!b) continue;
      if (b.kind === "row") rows.push(b.index);
      else {
        flush();
        out.push(
          <div key={b.key} data-anchor={anchorOf(b)} style={{ display: "flow-root" }}>
            {renderBlock(b)}
          </div>,
        );
      }
    }
    flush();
    return out;
  };

  /** Verknüpfung mit dem Editor: welcher Bereich steckt in diesem Block (Kopf und Positionen tragen eigene Anker) */
  const anchorOf = (b: Block): string | undefined => {
    if (b.kind === "totals") return "totals";
    if (b.kind === "closing") return "closing";
    if (b.kind === "extra") return `extra-${m.extras[b.index]?.key}`;
    if (b.kind === "p") return proposalAnchor(b.key);
    return undefined;
  };

  const pages = maxPages ? layout.slice(0, maxPages) : layout;

  return (
    // data-document-preview: Abbild des Dokuments in den Farben der Vorlage, nicht Teil der Bedienoberfläche
    <div ref={pagesRef} data-document-preview="" className={templateFontVariables} style={{ position: "relative", display: "flex", flexDirection: "column", gap, alignItems: "center" }}>
      {pages.map((indices, p) => (
        <Page key={p} template={t} model={m} pageNumber={p + 1} pageCount={layout.length} className={pageClassName}>
          {renderContent(indices)}
        </Page>
      ))}

      {/* Messbereich: gleiche Schrift, gleiche Breite, unsichtbar */}
      <div
        ref={measureRef}
        aria-hidden
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "165mm",
          visibility: "hidden",
          pointerEvents: "none",
          ...paperText(t),
        }}
      >
        <div data-mm-ruler style={{ height: "100mm", position: "absolute" }} />
        {blocks
          .filter((b) => b.kind !== "row")
          .map((b) => (
            <div key={b.key} data-block={b.key} style={{ display: "flow-root" }}>
              {renderBlock(b)}
            </div>
          ))}
        {table(m.rows.map((_, i) => i))}
      </div>
    </div>
  );
}

/** Blöcke des Leistungsangebots → Bereich im Editor */
function proposalAnchor(key: string): string | undefined {
  if (key === "p-costs" || key === "p-taxnotes") return "totals";
  if (key === "p-remarks") return "extra-conditions";
  if (key === "p-not") return "extra-notIncluded";
  if (key === "p-overview" || key.startsWith("p-part-") || key.startsWith("p-")) return "structure";
  return undefined;
}

const paperText = (t: TemplateConfig): React.CSSProperties => ({
  color: INK,
  fontFamily: FONT_STACKS[t.fontFamily],
  fontSize: "9.5pt",
  lineHeight: 1.45,
  textAlign: "left", // unabhängig vom Eltern-Element (z. B. <button>)
  fontVariantNumeric: "tabular-nums",
});

/** Ein A4-Blatt: Briefkopf nur auf Seite 1, Fußzeile und Seitenzahl auf jeder Seite. */
function Page({
  template: t,
  model: m,
  pageNumber,
  pageCount,
  className,
  children,
}: {
  template: TemplateConfig;
  model: RenderModel;
  pageNumber: number;
  pageCount: number;
  className?: string;
  children: React.ReactNode;
}) {
  const first = pageNumber === 1;
  const infoBelow = t.infoBlockPosition === "BELOW";
  const logoStyle: React.CSSProperties = {
    position: "absolute",
    top: "12mm",
    ...(t.logoPosition === "LEFT" && { left: "25mm" }),
    ...(t.logoPosition === "RIGHT" && { right: "20mm" }),
    ...(t.logoPosition === "CENTER" && { left: "50%", transform: "translateX(-50%)" }),
  };

  return (
    <div
      className={className}
      data-preview-page={pageNumber}
      style={{ position: "relative", width: "210mm", height: "297mm", flexShrink: 0, background: "#fff", overflow: "hidden", ...paperText(t) }}
    >
      {m.isDraft && (
        <div
          aria-hidden
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transform: "rotate(-30deg)",
            fontSize: "90pt",
            fontWeight: 800,
            letterSpacing: "0.1em",
            color: "rgba(15, 23, 42, 0.05)",
            pointerEvents: "none",
          }}
        >
          {docTexts(m.language).draft.toUpperCase()}
        </div>
      )}

      {first && m.layout !== "CLASSIC" && <LayoutHeader t={t} m={m} logo={logoStyle} />}

      {first && m.layout === "CLASSIC" && (
        <>
          {t.showFoldMarks && (
            <>
              <Mark top="105mm" width="5mm" />
              <Mark top="148.5mm" width="7mm" />
              <Mark top="210mm" width="5mm" />
            </>
          )}

          <div style={logoStyle}>
            {t.logoUrl ? (
              <img src={t.logoUrl} alt="Logo" style={{ width: `${t.logoWidth}mm`, maxHeight: "26mm", objectFit: "contain", display: "block" }} />
            ) : (
              <div style={{ color: t.primaryColor, fontWeight: 700, fontSize: `${Math.max(12, t.logoWidth / 3)}pt`, letterSpacing: "-0.02em", lineHeight: 1.1 }}>
                {m.senderLine.split(" · ")[0]}
              </div>
            )}
          </div>

          {/* Anschriftfeld: 20 mm links, 45 mm oben, 85 × 45 mm */}
          <div style={{ position: "absolute", left: "20mm", top: "45mm", width: "85mm", height: "45mm" }}>
            {t.showSenderLine && (
              <div
                style={{
                  position: "absolute",
                  top: "10.5mm",
                  left: "5mm",
                  right: "3mm",
                  fontSize: "6.5pt",
                  color: MUTED,
                  borderBottom: `0.2mm solid ${HAIRLINE}`,
                  paddingBottom: "0.6mm",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {m.senderLine}
              </div>
            )}
            <div data-anchor="buyer" style={{ position: "absolute", top: "17.7mm", left: "5mm", right: "3mm", fontSize: "10pt", lineHeight: 1.35 }}>
              {m.buyerLines.map((l, i) => (
                <div key={i}>{l}</div>
              ))}
            </div>
          </div>

          {!infoBelow && (
            <div data-anchor="info" style={{ position: "absolute", left: "125mm", top: "50mm", right: "20mm", fontSize: "8.5pt" }}>
              {m.info.map(([k, v], i) => (
                <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: "4mm", padding: "0.5mm 0" }}>
                  <span style={{ color: MUTED }}>{k}</span>
                  <span style={{ fontWeight: i === 0 ? 600 : 400, textAlign: "right" }}>{v}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Leistungsangebot: Kopfzeile ab Seite 2 */}
      {!first && m.proposal && (
        <div style={{ position: "absolute", top: "10mm", left: "25mm", right: "20mm", display: "flex", justifyContent: "space-between", fontFamily: FONT_STACKS[t.fontFamily], fontSize: "6.5pt", color: MUTED }}>
          <span>{m.proposal.runningHeader}</span>
          <span>{m.senderLine.split(" · ")[0]}</span>
        </div>
      )}

      {/* Inhalt – endet oberhalb der Fußzeile; was nicht passt, steht auf der nächsten Seite */}
      <div
        data-preview-content
        style={{
          position: "absolute",
          left: "25mm",
          right: "20mm",
          top: `${first ? m.firstTopMm : NEXT_TOP_MM}mm`,
          bottom: `${m.footerReserveMm}mm`,
          overflow: "hidden",
        }}
      >
        {children}
      </div>

      {m.layout !== "CLASSIC" ? (
        <LayoutFooter t={t} m={m} pageNumber={pageNumber} pageCount={pageCount} />
      ) : m.editorialFooter ? (
        <EditorialFooterBlock footer={m.editorialFooter} template={t} pageLabel={docTexts(m.language).page(pageNumber, pageCount)} />
      ) : (
        <>
          <div
            style={{
              position: "absolute",
              left: "25mm",
              right: "20mm",
              bottom: "10mm",
              display: "grid",
              gridTemplateColumns: `repeat(${m.footer.length}, minmax(0, 1fr))`,
              gap: "5mm",
              paddingTop: "3mm",
              borderTop: `0.3mm solid ${t.primaryColor}`,
              fontSize: "6.5pt",
              lineHeight: 1.5,
              color: MUTED,
            }}
          >
            {m.footer.map((col, i) => (
              <div key={i} style={{ overflowWrap: "anywhere" }}>
                {col.split("\n").map((line, j) => (
                  <div key={j} style={j === 0 ? { color: INK, fontWeight: 600 } : undefined}>
                    {line || " "}
                  </div>
                ))}
              </div>
            ))}
          </div>
          <div style={{ position: "absolute", right: "20mm", bottom: "4.5mm", fontSize: "6pt", color: MUTED }}>
            {docTexts(m.language).page(pageNumber, pageCount)}
          </div>
        </>
      )}
    </div>
  );
}

function EstimateTag({ lang }: { lang: DocLang }) {
  return (
    <span style={{ marginLeft: "1.5mm", fontSize: "6.5pt", fontWeight: 500, color: MUTED, border: `0.2mm solid ${HAIRLINE}`, borderRadius: "1mm", padding: "0 1mm", whiteSpace: "nowrap" }}>
      {docTexts(lang).estimateTag}
    </span>
  );
}

/** Teil- und Abschnittsüberschriften, Abschnittsabschluss – gleiche Gestaltung wie im PDF. */
function GroupRow({ row: r, template: t, lang }: { row: Exclude<RenderModel["rows"][number], { kind: "item" }>; template: TemplateConfig; lang: DocLang }) {
  const T = docTexts(lang);
  if (r.kind === "part")
    return (
      <div style={{ padding: "5mm 0 1.5mm", borderBottom: `0.4mm solid ${t.primaryColor}` }}>
        <div style={{ fontSize: "11pt", fontWeight: 700, color: t.primaryColor }}>
          <span style={{ marginRight: "2mm" }}>{r.label}</span>
          {r.title}
        </div>
        {r.description && <div style={{ fontSize: "8.5pt", color: MUTED, marginTop: "1mm", whiteSpace: "pre-line" }}>{r.description}</div>}
      </div>
    );
  if (r.kind === "section")
    return (
      <div style={{ padding: "3.5mm 1.2mm 1.2mm", borderBottom: `0.2mm solid ${HAIRLINE}` }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: "4mm", alignItems: "baseline" }}>
          <div style={{ fontSize: "9.5pt", fontWeight: 600 }}>
            <span style={{ color: t.primaryColor, marginRight: "2mm" }}>{r.label}</span>
            {r.title}
            {r.estimate && <EstimateTag lang={lang} />}
          </div>
          {r.period && <div style={{ fontSize: "8pt", color: MUTED, whiteSpace: "nowrap" }}>{r.period}</div>}
        </div>
        {r.description && <div style={{ fontSize: "8.5pt", color: MUTED, marginTop: "0.8mm", whiteSpace: "pre-line" }}>{r.description}</div>}
      </div>
    );
  return (
    <div style={{ padding: "1.5mm 1.2mm 2.5mm", fontSize: "8.5pt" }}>
      {r.result && (
        <div style={{ borderLeft: `0.6mm solid ${t.secondaryColor}`, background: "#f8fafc", padding: "1.5mm 2.5mm", margin: "0.5mm 0 1.5mm", whiteSpace: "pre-line" }}>
          <span style={{ fontWeight: 600 }}>{T.result}: </span>
          {r.result}
        </div>
      )}
      {r.notes.length > 0 && (
        <ul style={{ margin: "0 0 1mm", paddingLeft: "4mm", listStyleType: "disc", color: MUTED }}>
          {r.notes.map((n, j) => (
            <li key={j} style={{ whiteSpace: "pre-line" }}>
              {n}
            </li>
          ))}
        </ul>
      )}
      <div style={{ display: "flex", justifyContent: "space-between", gap: "4mm" }}>
        <span style={{ color: MUTED }}>{r.billing ? `${T.billingLabel}: ${r.billing}` : ""}</span>
        {r.subtotal && (
          <span style={{ whiteSpace: "nowrap", fontWeight: 600, color: r.estimate ? MUTED : INK }}>
            {r.subtotal[0]}: {r.subtotal[1]}
          </span>
        )}
      </div>
    </div>
  );
}

/** Fußzeile „Editorial“ – wie im PDF (PdfFooter): Akzentbalken, Mono-Raster, Seitenzahl rechts auf Höhe des Balkens */
function EditorialFooterBlock({ footer: e, template: t, pageLabel }: { footer: EditorialFooter; template: TemplateConfig; pageLabel: string }) {
  const grid: React.CSSProperties = { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: "5mm" };
  const col = (lines: string[], color: string, bold: boolean, i: number) => (
    <div key={i} style={{ overflowWrap: "anywhere" }}>
      {lines.map((line, j) => (
        <div key={j} style={{ color, fontWeight: bold && j === 0 ? 700 : 400 }}>
          {line}
        </div>
      ))}
    </div>
  );
  return (
    <div style={{ position: "absolute", left: "25mm", right: "20mm", top: `${297 - 10 - e.heightMm}mm`, fontFamily: FONT_STACKS[t.fontFamily], fontSize: "6.5pt", lineHeight: 1.5 }}>
      {/* Akzentbalken: kurz, kräftig, bündig links – bewusst nicht über die volle Breite */}
      <div style={{ width: "35mm", height: `${EDITORIAL_BAR_MM}mm`, background: EDITORIAL_INK, marginBottom: `${EDITORIAL_GAP_MM}mm` }} />
      <span style={{ position: "absolute", right: 0, top: "-0.9mm", fontSize: "6pt", lineHeight: 1.5, color: EDITORIAL_MUTED }}>
        {pageLabel}
      </span>
      <div style={grid}>{e.main.map((lines, i) => col(lines, EDITORIAL_INK, i === 0, i))}</div>
      {e.sub.some((l) => l.length > 0) && <div style={{ ...grid, marginTop: `${EDITORIAL_SUB_GAP_MM}mm` }}>{e.sub.map((lines, i) => col(lines, EDITORIAL_MUTED, false, i))}</div>}
    </div>
  );
}

function Mark({ top, width }: { top: string; width: string }) {
  return <div aria-hidden style={{ position: "absolute", left: 0, top, width, borderTop: "0.25mm solid #9ca3af" }} />;
}

/** Summenblock der Layout-Varianten · Leiste: GiroCode links daneben, Linie über dem Gesamtbetrag ·
 *  Kopfband: Gesamtbetrag farbig hinterlegt · Akzent: großer Betrag. Betrag überall in der Akzentfarbe */
function LayoutTotals({ m, t, totalsTop }: { m: RenderModel; t: TemplateConfig; totalsTop: number }) {
  const leiste = m.layout === "HORIZON";
  const band = m.layout === "COLOR_HEADER";
  const akzent = m.layout === "ACCENT_BANNER";
  return (
    <div style={{ display: "flex", justifyContent: m.giroCode ? "space-between" : "flex-end", alignItems: "flex-end", gap: "8mm", paddingTop: `${totalsTop}mm` }}>
      {m.giroCode && (
        <div style={{ display: "flex", alignItems: "flex-end", gap: "3mm" }}>
          <svg viewBox={`0 0 ${m.giroCode.length} ${m.giroCode.length}`} style={{ width: `${LEISTE.qrSize}mm`, display: "block" }} shapeRendering="crispEdges" aria-label="SEPA-GiroCode">
            <path d={qrPath(m.giroCode)} fill={INK} />
          </svg>
          <div style={{ fontSize: "7pt", lineHeight: 1.35, color: MUTED, maxWidth: "28mm" }}>{docTexts(m.language).giroHint}</div>
        </div>
      )}
      <div style={{ width: "80mm", fontSize: "9pt" }}>
        {m.totals.map((r) => (
          <div key={r.label} style={{ display: "flex", justifyContent: "space-between", gap: "3mm", padding: `${LAYOUT_TOTALS_ROW_MM}mm 0`, color: r.muted ? MUTED : INK }}>
            <span>{r.label}</span>
            <span style={{ whiteSpace: "nowrap" }}>{r.value}</span>
          </div>
        ))}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: "3mm",
            marginTop: "1.2mm",
            padding: band ? "1.8mm 2.5mm" : "1.8mm 0 0",
            borderTop: leiste ? `0.5mm solid ${t.secondaryColor}` : undefined,
            borderRadius: band ? "1mm" : undefined,
            background: band ? grossFill(t) : undefined,
            color: INK,
            fontWeight: 700,
            fontSize: akzent ? "11pt" : "10pt",
          }}
        >
          <span>{m.grossLabel}</span>
          <span style={{ whiteSpace: "nowrap", color: accentText(t, band ? grossFill(t) : undefined) }}>{m.grossValue}</span>
        </div>
        {m.estimate && (
          <div style={{ display: "flex", justifyContent: "space-between", gap: "3mm", marginTop: "1mm", fontSize: "8pt", color: MUTED }}>
            <span>{m.estimate.label}</span>
            <span style={{ whiteSpace: "nowrap" }}>{m.estimate.value}</span>
          </div>
        )}
      </div>
    </div>
  );
}

/** Logo oder Firmenname als Wortmarke – wie im klassischen Kopf */
function LogoMark({ t, m, maxHeight = "26mm" }: { t: TemplateConfig; m: RenderModel; maxHeight?: string }) {
  return t.logoUrl ? (
    <img src={t.logoUrl} alt="Logo" style={{ width: `${t.logoWidth}mm`, maxHeight, objectFit: "contain", display: "block" }} />
  ) : (
    <div style={{ color: t.primaryColor, fontWeight: 700, fontSize: `${Math.max(12, t.logoWidth / 3)}pt`, letterSpacing: "-0.02em", lineHeight: 1.1 }}>{m.senderLine.split(" · ")[0]}</div>
  );
}

/** Rechts neben der Anschrift: Angaben als Zeilen „Bezeichnung … Wert“ */
function InfoRows({ m, left, top }: { m: RenderModel; left: string; top: string }) {
  return (
    <div data-anchor="info" style={{ position: "absolute", left, top, right: "20mm", fontSize: "8.5pt" }}>
      {m.info.map(([k, v], i) => (
        <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: "4mm", padding: "0.4mm 0" }}>
          <span>{k}</span>
          <span style={{ fontWeight: i === 0 ? 600 : 400, textAlign: "right" }}>{v}</span>
        </div>
      ))}
    </div>
  );
}

/** Anschrift mit Absenderzeile darüber (DIN 5008), für alle Layout-Varianten gleich */
function BuyerBlock({ t, m, top }: { t: TemplateConfig; m: RenderModel; top: number }) {
  return (
    <div style={{ position: "absolute", left: "25mm", top: `${top - 5}mm`, width: "85mm" }}>
      <div style={{ height: "5mm", fontSize: "6.5pt", color: MUTED, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t.showSenderLine ? m.senderLine : ""}</div>
      <div data-anchor="buyer" style={{ fontSize: "9.5pt", lineHeight: 1.35 }}>
        {m.buyerLines.map((l, i) => (
          <div key={i}>{l}</div>
        ))}
      </div>
    </div>
  );
}

/** Kopf der Seite 1 für Leiste, Kopfband und Akzent (Gegenstück im PDF: PdfLayoutHeader) */
function LayoutHeader({ t, m, logo }: { t: TemplateConfig; m: RenderModel; logo: React.CSSProperties }) {
  const marks = t.showFoldMarks && (
    <>
      <Mark top="105mm" width="5mm" />
      <Mark top="148.5mm" width="7mm" />
      <Mark top="210mm" width="5mm" />
    </>
  );
  const company = m.senderLine.split(" · ")[0];

  if (m.layout === "HORIZON") {
    // Angaben ohne die Nummer (steht im Titel), höchstens fünf je Zeile
    const bar = m.info.slice(1);
    return (
      <>
        {marks}
        <div style={logo}>
          <LogoMark t={t} m={m} />
        </div>
        <BuyerBlock t={t} m={m} top={52} />
        <div
          data-anchor="info"
          style={{
            position: "absolute",
            left: "25mm",
            right: "20mm",
            top: `${LEISTE.barTop}mm`,
            height: `${leisteHeightMm(bar.length)}mm`,
            boxSizing: "border-box",
            padding: `${LEISTE.padMm}mm 3.5mm`,
            borderRadius: "1.5mm",
            background: tint(t.primaryColor, LEISTE.tint),
            display: "grid",
            gridTemplateColumns: `repeat(${Math.min(LEISTE.perRow, Math.max(1, bar.length))}, minmax(0, 1fr))`,
            gridAutoRows: `${LEISTE.rowMm}mm`,
            columnGap: "4mm",
            alignContent: "center",
          }}
        >
          {bar.map(([k, v]) => (
            <div key={k} style={{ minWidth: 0 }}>
              <div style={{ fontSize: "6.5pt", color: MUTED }}>{k}</div>
              <div style={{ fontSize: "8.5pt", fontWeight: 500, color: INK, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{v}</div>
            </div>
          ))}
        </div>
      </>
    );
  }

  if (m.layout === "COLOR_HEADER")
    return (
      <>
        {/* Schmales Farbband bis an die Papierränder, Logo oder Firmenname darin */}
        <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: `${KOPFBAND.bandHeight}mm`, background: t.primaryColor, display: "flex", alignItems: "center", padding: "0 20mm 0 25mm", boxSizing: "border-box" }}>
          {t.logoUrl ? (
            <div style={{ background: "#fff", borderRadius: "1.2mm", padding: "1.5mm 2.5mm", display: "flex", alignItems: "center" }}>
              <img src={t.logoUrl} alt="Logo" style={{ maxHeight: "9mm", maxWidth: "45mm", objectFit: "contain", display: "block" }} />
            </div>
          ) : (
            <span style={{ color: "#fff", fontWeight: 700, fontSize: "14pt", letterSpacing: "-0.01em" }}>{company}</span>
          )}
        </div>
        {marks}
        <BuyerBlock t={t} m={m} top={KOPFBAND.blockTop} />
        <InfoRows m={m} left="112mm" top={`${KOPFBAND.blockTop}mm`} />
      </>
    );

  // ACCENT_BANNER: Akzent
  return (
    <>
      {marks}
      <div style={{ position: "absolute", left: "25mm", top: `${AKZENT.headTop}mm`, display: "flex", alignItems: "center", gap: "3mm" }}>
        {t.logoUrl ? (
          <img src={t.logoUrl} alt="Logo" style={{ maxHeight: "10mm", maxWidth: "40mm", objectFit: "contain", display: "block" }} />
        ) : (
          <span style={{ width: "8mm", height: "8mm", borderRadius: "1.6mm", background: t.primaryColor, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700, fontSize: "9pt" }}>{monogram(company)}</span>
        )}
        <span style={{ fontWeight: 600, fontSize: "10pt" }}>{company}</span>
      </div>
      <BuyerBlock t={t} m={m} top={AKZENT.blockTop} />
      <InfoRows m={m} left="112mm" top={`${AKZENT.blockTop}mm`} />
    </>
  );
}

/** Fußzeile der Layout-Varianten: Spalten aus den Firmeneinstellungen, Seitenzahl rechts unten
 *  (Gegenstück im PDF: PdfLayoutFooter) · Leiste: getönte Fläche · Kopfband: Farbkante am Seitenende ·
 *  Akzent: feine Linie, erste Zeile je Spalte in der Primärfarbe */
function LayoutFooter({ t, m, pageNumber, pageCount }: { t: TemplateConfig; m: RenderModel; pageNumber: number; pageCount: number }) {
  const pageNo = docTexts(m.language).page(pageNumber, pageCount);
  const leiste = m.layout === "HORIZON";
  const band = m.layout === "COLOR_HEADER";
  return (
    <>
      <div
        style={{
          position: "absolute",
          left: "25mm",
          right: "20mm",
          bottom: "10mm",
          display: "grid",
          gridTemplateColumns: `repeat(${m.footer.length}, minmax(0, 1fr))`,
          gap: "5mm",
          fontSize: "6.5pt",
          lineHeight: 1.5,
          color: MUTED,
          ...(leiste
            ? { padding: `${LEISTE.footerPadMm}mm 3.5mm`, borderRadius: "1.5mm", background: tint(t.primaryColor, LEISTE.footerTint) }
            : band
              ? {}
              : { paddingTop: "3mm", borderTop: `0.2mm solid ${HAIRLINE}` }),
        }}
      >
        {m.footer.map((col, i) => (
          <div key={i} style={{ overflowWrap: "anywhere" }}>
            {col.split("\n").map((line, j) => (
              <div key={j} style={j === 0 ? { color: m.layout === "ACCENT_BANNER" ? t.primaryColor : INK, fontWeight: 600 } : undefined}>
                {line || " "}
              </div>
            ))}
          </div>
        ))}
      </div>
      {band && <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: `${KOPFBAND.edgeMm}mm`, background: t.primaryColor }} />}
      <div style={{ position: "absolute", right: "20mm", bottom: band ? "5mm" : "4.5mm", fontSize: "6pt", color: MUTED }}>{pageNo}</div>
    </>
  );
}

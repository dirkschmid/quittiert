import { richText } from "@/features/documents/structure";
import { APP_NAME } from "@/lib/brand";
import "server-only";
import path from "node:path";
import { Fragment } from "react";
import { Document, Font, Image, Page, Path, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import { PDF_LONG_TEXT_CHARS, type RenderModel, type RenderRow } from "./render-model";
import { PdfProposal } from "./pdf-proposal";
import { docTexts, type DocLang } from "@/lib/doc-i18n";
import { tableSpacing, type TemplateConfig } from "./types";
import { accentText, AKZENT, grossFill, KOPFBAND, LAYOUT_TOTALS_ROW_MM, LEISTE, leisteHeightMm, monogram, qrPath, TABLE_LOOK, tint } from "./layouts";
import { EDITORIAL_BAR_MM, EDITORIAL_GAP_MM, EDITORIAL_INK, EDITORIAL_MUTED, EDITORIAL_SUB_GAP_MM } from "./footer";

/**
 * DIN-A4-PDF (DIN 5008 Form B) – zeichnet dasselbe Render-Modell wie die HTML-Vorschau.
 * Unterschied zur Vorschau: echter Seitenumbruch. Fußzeile & Seitenzahl wiederholen sich,
 * Briefkopf, Anschriftfeld und Infoblock stehen nur auf Seite 1.
 */

const fontDir = path.join(process.cwd(), "node_modules", "@fontsource");
const file = (family: string, weight: number) => path.join(fontDir, family, "files", `${family}-latin-${weight}-normal.woff`);

let fontsRegistered = false;
/** Auch für Mahnungen und andere Briefe im Vorlagen-Design. */
export const registerTemplateFonts = () => registerFonts();

function registerFonts() {
  if (fontsRegistered) return;
  Font.register({
    family: "Inter",
    fonts: [400, 500, 600, 700].map((w) => ({ src: file("inter", w), fontWeight: w })),
  });
  Font.register({
    family: "Roboto",
    fonts: [
      { src: file("roboto", 400), fontWeight: 400 },
      { src: file("roboto", 500), fontWeight: 500 },
      { src: file("roboto", 500), fontWeight: 600 },
      { src: file("roboto", 700), fontWeight: 700 },
    ],
  });
  Font.register({
    family: "Merriweather",
    fonts: [
      { src: file("merriweather", 400), fontWeight: 400 },
      { src: file("merriweather", 400), fontWeight: 500 },
      { src: file("merriweather", 700), fontWeight: 600 },
      { src: file("merriweather", 700), fontWeight: 700 },
    ],
  });
  Font.register({
    family: "JetBrainsMono",
    fonts: [400, 500, 600, 700].map((w) => ({ src: file("jetbrains-mono", w), fontWeight: w })),
  });
  Font.register({
    family: "RobotoMono",
    fonts: [400, 500, 600, 700].map((w) => ({ src: file("roboto-mono", w), fontWeight: w })),
  });
  // Keine automatische Silbentrennung (würde Artikelnamen und Nummern zerreißen)
  Font.registerHyphenationCallback((word) => [word]);
  fontsRegistered = true;
}

const INK = "#1f2937";
/** 1 mm in pt – Linienstärken in react-pdf sind Punkte */
const MM = 2.835;
const MUTED = "#6b7280";
const HAIRLINE = "#e5e7eb";

const s = StyleSheet.create({
  page: { fontSize: 9.5, color: INK, lineHeight: 1.45, paddingTop: "20mm", paddingLeft: "25mm", paddingRight: "20mm" },
  muted: { color: MUTED },
});

/** Nur PNG/JPEG werden von react-pdf eingebettet. Gespeicherte Logos löst withEmbeddedLogo() vorher in eine Data-URL auf. */
const embeddableLogo = (url: string | null) => (url && /^data:image\/(png|jpeg);/.test(url) ? url : null);

/**
 * `pdfa`: als PDF/A-3b (Archivformat mit eingebetteten Schriften und Farbprofil). Grundlage für ZUGFeRD, die
 * Rechnungsdaten hängt embedFacturX() danach an.
 */
export function PdfDocument({ template: t, model: m, title, pdfa }: { template: TemplateConfig; model: RenderModel; title: string; pdfa?: boolean }) {
  registerFonts();
  const sp = tableSpacing(t.tableDensity);
  const look = TABLE_LOOK[m.layout];
  const infoBelow = t.infoBlockPosition === "BELOW";
  const logo = embeddableLogo(t.logoUrl);

  const logoPos =
    t.logoPosition === "LEFT"
      ? { left: "25mm" }
      : t.logoPosition === "RIGHT"
        ? { right: "20mm" }
        : { left: `${105 - t.logoWidth / 2}mm` };

  return (
    // PDF/A: pdfkit schreibt den Autor unmaskiert in die XMP-Metadaten, ein „&“ im Firmennamen machte sie ungültig
    <Document title={title} author={pdfa ? undefined : m.senderLine.split(" · ")[0]} creator={APP_NAME} producer={APP_NAME} language="de-DE" conformance={pdfa ? "PDF/A-3b" : undefined}>
      <Page size="A4" style={[s.page, { fontFamily: t.fontFamily, paddingBottom: `${m.footerReserveMm}mm` }]}>
        {/* ── Seite 1: Briefkopf ── */}
        {t.showFoldMarks && (
          <>
            <View style={{ position: "absolute", left: 0, top: "105mm", width: "5mm", borderTopWidth: 0.7, borderTopColor: "#9ca3af" }} />
            <View style={{ position: "absolute", left: 0, top: "148.5mm", width: "7mm", borderTopWidth: 0.7, borderTopColor: "#9ca3af" }} />
            <View style={{ position: "absolute", left: 0, top: "210mm", width: "5mm", borderTopWidth: 0.7, borderTopColor: "#9ca3af" }} />
          </>
        )}

        {m.isDraft && (
          <Text
            fixed
            style={{ position: "absolute", top: "130mm", left: "15mm", width: "180mm", textAlign: "center", fontSize: 90, fontWeight: 700, color: "#0f172a", opacity: 0.05, transform: "rotate(-30deg)" }}
          >
            {docTexts(m.language).draft.toUpperCase()}
          </Text>
        )}

        {/* Fixierte Elemente zuerst: nach Inhalten mit erzwungenem Seitenumbruch setzt react-pdf sie sonst falsch */}
        <PdfFooter m={m} t={t} />
        {/* Leistungsangebot: Kopfzeile ab Seite 2 */}
        {m.proposal ? (
          <View fixed style={{ position: "absolute", top: "10mm", left: "25mm", right: "20mm", flexDirection: "row", justifyContent: "space-between", fontFamily: t.fontFamily, fontSize: 6.5, color: MUTED }}>
            <Text render={({ pageNumber }) => (pageNumber > 1 ? m.proposal!.runningHeader : "")} />
            <Text render={({ pageNumber }) => (pageNumber > 1 ? m.senderLine.split(" · ")[0] : "")} />
          </View>
        ) : null}

        {m.layout !== "CLASSIC" ? (
          <PdfLayoutHeader m={m} t={t} logo={logo} logoPos={logoPos} />
        ) : (
          <>
            <View style={{ position: "absolute", top: "12mm", ...logoPos }}>
              {logo ? (
                // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf-Image kennt kein alt-Attribut
                <Image src={logo} style={{ width: `${t.logoWidth}mm`, maxHeight: "26mm", objectFit: "contain" }} />
              ) : (
                <Text style={{ color: t.primaryColor, fontWeight: 700, fontSize: Math.max(12, t.logoWidth / 3), letterSpacing: -0.3 }}>
                  {m.senderLine.split(" · ")[0]}
                </Text>
              )}
            </View>

            <View style={{ position: "absolute", left: "25mm", top: "45mm", width: "80mm", height: "45mm" }}>
              {t.showSenderLine && (
                <Text style={{ position: "absolute", top: "10.5mm", left: 0, right: "3mm", fontSize: 6.5, color: MUTED, borderBottomWidth: 0.5, borderBottomColor: HAIRLINE, paddingBottom: 1.5 }}>
                  {m.senderLine}
                </Text>
              )}
              <View style={{ position: "absolute", top: "17.7mm", left: 0, right: "3mm", fontSize: 10, lineHeight: 1.35 }}>
                {m.buyerLines.map((l, i) => (
                  <Text key={i}>{l}</Text>
                ))}
              </View>
            </View>

            {!infoBelow && (
              <View style={{ position: "absolute", left: "125mm", top: "50mm", right: "20mm", fontSize: 8.5 }}>
                {m.info.map(([k, v], i) => (
                  <View key={k} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 1.4 }}>
                    <Text style={s.muted}>{k}</Text>
                    <Text style={{ fontWeight: i === 0 ? 600 : 400, textAlign: "right" }}>{v}</Text>
                  </View>
                ))}
              </View>
            )}
          </>
        )}

        {/* Abstand bis zum Inhaltsbeginn (nur Seite 1) */}
        <View style={{ height: `${m.firstTopMm - 20}mm` }} />

        {infoBelow && m.layout === "CLASSIC" && (
          <View style={{ flexDirection: "row", justifyContent: "space-between", borderTopWidth: 0.5, borderBottomWidth: 0.5, borderColor: HAIRLINE, paddingVertical: "2mm", marginBottom: "7mm", fontSize: 8 }}>
            {m.info.map(([k, v]) => (
              <View key={k}>
                <Text style={{ color: MUTED, fontSize: 6.5, textTransform: "uppercase", letterSpacing: 0.3 }}>{k}</Text>
                <Text style={{ fontWeight: 500 }}>{v}</Text>
              </View>
            ))}
          </View>
        )}

        {/* ── Inhalt (fließt über Seiten) ── */}
        {m.proposal ? (
          <PdfProposal m={m} t={t} />
        ) : (
          <>
            {m.layout === "CLASSIC" ? (
              <View style={{ flexDirection: "row", alignItems: "flex-end", marginBottom: "5mm" }}>
                <Text style={{ fontSize: 15, fontWeight: 700, color: t.primaryColor, marginRight: "3mm" }}>{m.title}</Text>
                <Text style={{ fontSize: 10, color: MUTED, marginBottom: 1.5 }}>{m.number}</Text>
              </View>
            ) : m.layout === "HORIZON" ? (
              <View style={{ flexDirection: "row", alignItems: "flex-end", marginBottom: "5mm" }}>
                <Text style={{ fontSize: 15, fontWeight: 700, color: t.primaryColor, marginRight: "3mm" }}>{m.title}</Text>
                <Text style={{ fontSize: 10, color: MUTED, marginBottom: 1.5 }}>{m.number}</Text>
              </View>
            ) : m.layout === "COLOR_HEADER" ? (
              <Text style={{ fontSize: 12, fontWeight: 700, color: t.primaryColor, marginBottom: "4mm" }}>{m.titleLine}</Text>
            ) : (
              // Großer Titel, Nummer darunter, kurzer Strich in der Akzentfarbe
              <View style={{ marginBottom: "6mm" }}>
                <Text style={{ fontSize: 18, fontWeight: 700, color: INK, lineHeight: 1.15 }}>{m.title}</Text>
                <Text style={{ fontSize: 9.5, color: MUTED, marginTop: "0.8mm" }}>{m.number}</Text>
                <View style={{ width: `${AKZENT.barWidth}mm`, height: `${AKZENT.barHeight}mm`, backgroundColor: t.secondaryColor, marginTop: "3mm" }} />
              </View>
            )}

            {m.subject ? <Text style={{ fontWeight: 700, marginBottom: "4mm" }}>{m.subject}</Text> : null}
            <Text style={{ marginBottom: "1.5mm" }}>{m.salutation}</Text>
            {m.intro ? <Text style={{ marginBottom: "5mm" }}>{m.intro}</Text> : null}

            {/* Tabellenkopf wiederholt sich auf Folgeseiten – nur solange die Tabelle läuft (fixed gilt innerhalb der umgebenden View) */}
            <View>
            <View
              fixed
              style={{
                flexDirection: "row",
                paddingBottom: look.headTop || look.headFill ? "1.8mm" : "1.6mm",
                paddingTop: look.headTop || look.headFill ? "1.8mm" : 0,
                ...(look.headFill ? { backgroundColor: look.headFill(t) } : {}),
                ...(look.headTop ? { borderTopWidth: look.headTop(t).w * MM, borderTopColor: look.headTop(t).color } : {}),
                ...(look.headBottom ? { borderBottomWidth: look.headBottom(t).w * MM, borderBottomColor: look.headBottom(t).color } : {}),
              }}
            >
              {m.columns.map((col) => (
                <Text
                  key={col.key}
                  style={{
                    ...(col.width ? { width: `${col.width}mm` } : { flex: 1 }),
                    paddingHorizontal: "1.2mm",
                    textAlign: col.align,
                    fontSize: look.upper ? 7 : 8,
                    fontWeight: look.upper && m.layout === "CLASSIC" ? 600 : 700,
                    ...(look.upper ? { textTransform: "uppercase" as const, letterSpacing: 0.35 } : {}),
                    color: look.headColor(t),
                  }}
                >
                  {col.label}
                </Text>
              ))}
            </View>
            {m.rows.map((row, i) => {
              // Abschnittsabschluss steht immer zusammen mit der letzten Position (nie allein auf der Folgeseite)
              if (row.kind === "sectionEnd" && m.rows[i - 1]?.kind === "item") return null;
              if (row.kind !== "item") return <PdfGroupRow key={i} row={row} template={t} lang={m.language} />;
              const end = m.rows[i + 1]?.kind === "sectionEnd" ? (m.rows[i + 1] as Exclude<RenderRow, { kind: "item" }>) : null;
              // Sehr lange Beschreibung (siehe PDF_LONG_TEXT_CHARS): Zeile mit Titel und Betrag bleibt zusammen, die
              // Beschreibung folgt darunter in der Titelspalte und bricht über Seiten um
              const long = (row.description?.length ?? 0) > PDF_LONG_TEXT_CHARS;
              const titleAt = m.columns.findIndex((c) => c.key === "title");
              const widthOf = (cols: typeof m.columns) => cols.reduce((sum, c) => sum + (c.width ?? 0), 0);
              const rowStyle = { ...(look.rowLines ? { borderBottomWidth: 0.5, borderBottomColor: HAIRLINE } : {}), paddingVertical: `${sp.rowY + look.rowPad}mm` };
              const longDescription = long ? (
                <Text
                  style={{
                    fontSize: 8,
                    color: MUTED,
                    marginLeft: `${widthOf(m.columns.slice(0, titleAt)) + 1.2}mm`,
                    marginRight: `${widthOf(m.columns.slice(titleAt + 1)) + 1.2}mm`,
                    ...rowStyle,
                    paddingTop: 0,
                  }}
                >
                  {row.description}
                </Text>
              ) : null;
              const line = (
                <View wrap={false} style={{ flexDirection: "row", ...(long ? { paddingVertical: rowStyle.paddingVertical } : rowStyle) }}>
                  {m.columns.map((col) =>
                    col.key === "title" ? (
                      <View key={col.key} style={{ flex: 1, paddingHorizontal: "1.2mm" }}>
                        <Text style={{ fontSize: 9, fontWeight: look.boldTitle ? 600 : 500 }}>
                          {row.title}
                          {row.estimate ? <Text style={{ fontSize: 6.5, color: MUTED }}>{`  · ${docTexts(m.language).estimateTag}`}</Text> : null}
                        </Text>
                        {row.description && !long ? <Text style={{ fontSize: 8, color: MUTED, marginTop: `${sp.descriptionGap}mm` }}>{row.description}</Text> : null}
                      </View>
                    ) : (
                      <Text
                        key={col.key}
                        style={{
                          width: `${col.width}mm`,
                          paddingHorizontal: "1.2mm",
                          textAlign: col.align,
                          fontSize: 9,
                          color: col.key === "pos" || col.key === "art" || row.estimate ? MUTED : INK,
                        }}
                      >
                        {row.cells[col.key]}
                      </Text>
                    ),
                  )}
                </View>
              );
              if (long)
                return (
                  <Fragment key={i}>
                    {line}
                    {longDescription}
                    {end ? (
                      <View wrap={false}>
                        <PdfGroupRow row={end} template={t} lang={m.language} />
                      </View>
                    ) : null}
                  </Fragment>
                );
              return end ? (
                <View key={i} wrap={false}>
                  {line}
                  <PdfGroupRow row={end} template={t} lang={m.language} />
                </View>
              ) : (
                <Fragment key={i}>{line}</Fragment>
              );
            })}
            </View>

            {m.layout !== "CLASSIC" ? (
              <PdfLayoutTotals m={m} t={t} totalsTop={sp.totalsTop} />
            ) : (
            <View wrap={false} style={{ flexDirection: "row", justifyContent: "flex-end", marginTop: `${sp.totalsTop}mm` }}>
              <View style={{ width: "72mm", fontSize: 9 }}>
                {m.totals.map((r) => (
                  <View key={r.label} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: `${sp.totalsY}mm`, color: r.muted ? MUTED : INK }}>
                    <Text>{r.label}</Text>
                    <Text>{r.value}</Text>
                  </View>
                ))}
                <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: "1.5mm", paddingTop: "2mm", borderTopWidth: 1.7, borderTopColor: t.secondaryColor, fontWeight: 700, fontSize: 10.5 }}>
                  <Text>{m.grossLabel}</Text>
                  <Text style={{ color: accentText(t) }}>{m.grossValue}</Text>
                </View>
                {m.estimate ? (
                  <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: "2mm", fontSize: 8, color: MUTED }}>
                    <Text>{m.estimate.label}</Text>
                    <Text>{m.estimate.value}</Text>
                  </View>
                ) : null}
              </View>
            </View>
            )}

            {m.notes.map((n) => (
              <Text key={n} style={{ marginTop: "3mm", fontSize: 8, color: MUTED }}>
                {n}
              </Text>
            ))}

            {m.extras.map((e) => (
              <View key={e.title} wrap={false} style={{ marginTop: "5mm" }}>
                <Text style={{ fontSize: 7, fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.35, color: t.primaryColor, marginBottom: "1.2mm" }}>{e.title}</Text>
                {e.items.map((x, j) => (
                  <View key={j} style={{ flexDirection: "row", fontSize: 8.5, marginBottom: 1.5 }}>
                    <Text style={{ width: "4mm" }}>•</Text>
                    {/* „**Titel:** Text“ aus Textbausteinen: Titel fett, Rest normal */}
                    <Text style={{ flex: 1 }}>
                      {richText(x).map((r, k) =>
                        r.bold ? (
                          <Text key={k} style={{ fontWeight: 600 }}>
                            {r.text}
                          </Text>
                        ) : (
                          r.text
                        ),
                      )}
                    </Text>
                  </View>
                ))}
              </View>
            ))}
          </>
        )}

        <View wrap={false}>
          {m.closing ? <Text style={{ marginTop: "4mm" }}>{m.closing}</Text> : null}
          <Text style={{ marginTop: "3mm" }}>{m.signoff}</Text>
          <Text style={{ marginTop: "1mm", fontWeight: 500 }}>{m.signature}</Text>
        </View>

      </Page>
    </Document>
  );
}

/** Teil- und Abschnittsüberschriften, Abschnittsabschluss – wie in der HTML-Vorschau. */
function PdfGroupRow({ row: r, template: t, lang }: { row: Exclude<RenderRow, { kind: "item" }>; template: TemplateConfig; lang: DocLang }) {
  const T = docTexts(lang);
  if (r.kind === "part")
    return (
      // minPresenceAhead: Überschrift nie allein am Seitenende
      <View wrap={false} minPresenceAhead={60} style={{ paddingTop: "5mm", paddingBottom: "1.5mm", borderBottomWidth: 1.1, borderBottomColor: t.primaryColor }}>
        <Text style={{ fontSize: 11, fontWeight: 700, color: t.primaryColor }}>
          {r.label}
          {"  "}
          {r.title}
        </Text>
        {r.description ? <Text style={{ fontSize: 8.5, color: MUTED, marginTop: "1mm" }}>{r.description}</Text> : null}
      </View>
    );
  if (r.kind === "section")
    return (
      <View wrap={false} minPresenceAhead={40} style={{ paddingTop: "3.5mm", paddingBottom: "1.2mm", paddingHorizontal: "1.2mm", borderBottomWidth: 0.5, borderBottomColor: HAIRLINE }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text style={{ fontSize: 9.5, fontWeight: 600, flex: 1 }}>
            <Text style={{ color: t.primaryColor }}>{r.label}</Text>
            {"  "}
            {r.title}
            {r.estimate ? <Text style={{ fontSize: 6.5, color: MUTED, fontWeight: 400 }}>{`  · ${T.estimateUnbinding}`}</Text> : null}
          </Text>
          {r.period ? <Text style={{ fontSize: 8, color: MUTED, marginLeft: "4mm" }}>{r.period}</Text> : null}
        </View>
        {r.description ? <Text style={{ fontSize: 8.5, color: MUTED, marginTop: "0.8mm" }}>{r.description}</Text> : null}
      </View>
    );
  return (
    <View wrap={false} style={{ paddingTop: "1.5mm", paddingBottom: "2.5mm", paddingHorizontal: "1.2mm", fontSize: 8.5 }}>
      {r.result ? (
        <View style={{ borderLeftWidth: 1.7, borderLeftColor: t.secondaryColor, backgroundColor: "#f8fafc", paddingVertical: "1.5mm", paddingHorizontal: "2.5mm", marginBottom: "1.5mm" }}>
          <Text>
            <Text style={{ fontWeight: 600 }}>{T.result}: </Text>
            {r.result}
          </Text>
        </View>
      ) : null}
      {r.notes.map((n, j) => (
        <View key={j} style={{ flexDirection: "row", color: MUTED, marginBottom: 1 }}>
          <Text style={{ width: "4mm" }}>•</Text>
          <Text style={{ flex: 1 }}>{n}</Text>
        </View>
      ))}
      <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: r.notes.length ? "1mm" : 0 }}>
        <Text style={{ color: MUTED, flex: 1 }}>{r.billing ? `${T.billingLabel}: ${r.billing}` : ""}</Text>
        {r.subtotal ? (
          <Text style={{ fontWeight: 600, color: r.estimate ? MUTED : INK }}>
            {r.subtotal[0]}: {r.subtotal[1]}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/**
 * Fußzeile und Seitenzahl auf jeder Seite – auch für Mahnungen (dunning-pdf.tsx).
 * Seitenzahl von oben verankert und mit fester Breite: mit „bottom“ oder ohne Breite verschwindet der dynamische
 * Text („von N“ steht erst nach dem Umbruch fest) auf manchen Seiten.
 */
export function PdfFooter({ m, t }: { m: RenderModel; t: TemplateConfig }) {
  if (m.layout !== "CLASSIC") return <PdfLayoutFooter m={m} t={t} />;
  const e = m.editorialFooter;
  if (e) {
    const top = 297 - 10 - e.heightMm;
    const mono = t.fontFamily; // eine Schrift je Vorlage
    const col = (lines: string[], color: string, bold: boolean) =>
      lines.map((line, j) => (
        <Text key={j} style={{ color, fontWeight: bold && j === 0 ? 700 : 400 }}>
          {line}
        </Text>
      ));
    return (
      <>
        <View fixed style={{ position: "absolute", left: "25mm", right: "20mm", top: `${top}mm`, fontFamily: mono, fontSize: 6.5, lineHeight: 1.5 }}>
          {/* Akzentbalken: kurz, kräftig, bündig links – bewusst nicht über die volle Breite */}
          <View style={{ width: "35mm", height: `${EDITORIAL_BAR_MM}mm`, backgroundColor: EDITORIAL_INK, marginBottom: `${EDITORIAL_GAP_MM}mm` }} />
          <View style={{ flexDirection: "row" }}>
            {e.main.map((lines, i) => (
              <View key={i} style={{ flex: 1, paddingRight: "5mm" }}>
                {col(lines, EDITORIAL_INK, i === 0)}
              </View>
            ))}
          </View>
          {e.sub.some((l) => l.length) ? (
            <View style={{ flexDirection: "row", marginTop: `${EDITORIAL_SUB_GAP_MM}mm` }}>
              {e.sub.map((lines, i) => (
                <View key={i} style={{ flex: 1, paddingRight: "5mm" }}>
                  {col(lines, EDITORIAL_MUTED, false)}
                </View>
              ))}
            </View>
          ) : null}
        </View>
        <Text
          fixed
          style={{ position: "absolute", left: "150mm", top: `${top - 0.9}mm`, width: "40mm", textAlign: "right", fontFamily: mono, fontSize: 6, color: EDITORIAL_MUTED }}
          render={({ pageNumber, totalPages }) => docTexts(m.language).page(pageNumber, totalPages)}
        />
      </>
    );
  }
  return (
    <>
      <View
        fixed
        style={{
          position: "absolute",
          left: "25mm",
          right: "20mm",
          bottom: "10mm",
          flexDirection: "row",
          paddingTop: "3mm",
          borderTopWidth: 0.85,
          borderTopColor: t.primaryColor,
          fontSize: 6.5,
          lineHeight: 1.5,
          color: MUTED,
        }}
      >
        {m.footer.map((col, i) => (
          <View key={i} style={{ flex: 1, paddingRight: i < m.footer.length - 1 ? "5mm" : 0 }}>
            {col.split("\n").map((line, j) => (
              <Text key={j} style={j === 0 ? { color: INK, fontWeight: 600 } : undefined}>
                {line || " "}
              </Text>
            ))}
          </View>
        ))}
      </View>
      <Text
        fixed
        style={{ position: "absolute", left: "150mm", top: "288mm", width: "40mm", textAlign: "right", fontSize: 6, color: MUTED }}
        render={({ pageNumber, totalPages }) => docTexts(m.language).page(pageNumber, totalPages)}
      />
    </>
  );
}


/** Fußzeile der Layout-Varianten – wie LayoutFooter in der Vorschau */
function PdfLayoutFooter({ m, t }: { m: RenderModel; t: TemplateConfig }) {
  const pageNo = ({ pageNumber, totalPages }: { pageNumber: number; totalPages: number }) => docTexts(m.language).page(pageNumber, totalPages);
  const leiste = m.layout === "HORIZON";
  const band = m.layout === "COLOR_HEADER";
  return (
    <>
      <View
        fixed
        style={{
          position: "absolute",
          left: "25mm",
          right: "20mm",
          bottom: "10mm",
          flexDirection: "row",
          fontSize: 6.5,
          lineHeight: 1.5,
          color: MUTED,
          ...(leiste
            ? { paddingVertical: `${LEISTE.footerPadMm}mm`, paddingHorizontal: "3.5mm", borderRadius: "1.5mm", backgroundColor: tint(t.primaryColor, LEISTE.footerTint) }
            : band
              ? {}
              : { paddingTop: "3mm", borderTopWidth: 0.2 * MM, borderTopColor: HAIRLINE }),
        }}
      >
        {m.footer.map((col, i) => (
          <View key={i} style={{ flex: 1, paddingRight: i < m.footer.length - 1 ? "5mm" : 0 }}>
            {col.split("\n").map((line, j) => (
              <Text key={j} style={j === 0 ? { color: m.layout === "ACCENT_BANNER" ? t.primaryColor : INK, fontWeight: 600 } : undefined}>
                {line || " "}
              </Text>
            ))}
          </View>
        ))}
      </View>
      {band ? <View fixed style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: `${KOPFBAND.edgeMm}mm`, backgroundColor: t.primaryColor }} /> : null}
      <Text fixed style={{ position: "absolute", left: "150mm", top: band ? "287.5mm" : "288mm", width: "40mm", textAlign: "right", fontSize: 6, color: MUTED }} render={pageNo} />
    </>
  );
}

/** Kopf der Seite 1 für Leiste, Kopfband und Akzent – wie LayoutHeader in der Vorschau */
function PdfLayoutHeader({ m, t, logo, logoPos }: { m: RenderModel; t: TemplateConfig; logo: string | null; logoPos: { left?: string; right?: string } }) {
  const company = m.senderLine.split(" · ")[0];
  const logoMark = logo ? (
    // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf-Image kennt kein alt-Attribut
    <Image src={logo} style={{ width: `${t.logoWidth}mm`, maxHeight: "26mm", objectFit: "contain" }} />
  ) : (
    <Text style={{ color: t.primaryColor, fontWeight: 700, fontSize: Math.max(12, t.logoWidth / 3), letterSpacing: -0.3 }}>{company}</Text>
  );
  const info = (top: number) => (
    <View style={{ position: "absolute", left: "112mm", top: `${top}mm`, right: "20mm", fontSize: 8.5 }}>
      {m.info.map(([k, v], i) => (
        <View key={k} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 1.1 }}>
          <Text>{k}</Text>
          <Text style={{ fontWeight: i === 0 ? 600 : 400, textAlign: "right" }}>{v}</Text>
        </View>
      ))}
    </View>
  );
  // Anschrift mit Absenderzeile darüber (DIN 5008)
  const buyer = (top: number) => (
    <View style={{ position: "absolute", left: "25mm", top: `${top - 5}mm`, width: "85mm" }}>
      <Text style={{ height: "5mm", fontSize: 6.5, color: MUTED }}>{t.showSenderLine ? m.senderLine : " "}</Text>
      <View style={{ fontSize: 9.5, lineHeight: 1.35 }}>
        {m.buyerLines.map((l, i) => (
          <Text key={i}>{l}</Text>
        ))}
      </View>
    </View>
  );

  if (m.layout === "HORIZON") {
    // Angaben ohne die Nummer (steht im Titel), höchstens fünf je Zeile
    const bar = m.info.slice(1);
    const rows: [string, string][][] = [];
    for (let i = 0; i < bar.length; i += LEISTE.perRow) rows.push(bar.slice(i, i + LEISTE.perRow));
    const cols = Math.min(LEISTE.perRow, Math.max(1, bar.length));
    return (
      <>
        <View style={{ position: "absolute", top: "12mm", ...logoPos }}>{logoMark}</View>
        {buyer(52)}
        <View
          style={{
            position: "absolute",
            left: "25mm",
            right: "20mm",
            top: `${LEISTE.barTop}mm`,
            height: `${leisteHeightMm(bar.length)}mm`,
            paddingVertical: `${LEISTE.padMm}mm`,
            paddingHorizontal: "3.5mm",
            borderRadius: "1.5mm",
            backgroundColor: tint(t.primaryColor, LEISTE.tint),
            justifyContent: "center",
          }}
        >
          {rows.map((r, ri) => (
            <View key={ri} style={{ flexDirection: "row", height: `${LEISTE.rowMm}mm`, alignItems: "center" }}>
              {Array.from({ length: cols }, (_, ci) => {
                const cell = r[ci];
                return (
                  <View key={ci} style={{ flex: 1, paddingRight: ci < cols - 1 ? "4mm" : 0 }}>
                    {cell ? (
                      <>
                        <Text style={{ fontSize: 6.5, color: MUTED }}>{cell[0]}</Text>
                        <Text style={{ fontSize: 8.5, fontWeight: 500 }}>{cell[1]}</Text>
                      </>
                    ) : null}
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      </>
    );
  }

  if (m.layout === "COLOR_HEADER")
    return (
      <>
        {/* Schmales Farbband bis an die Papierränder, Logo oder Firmenname darin */}
        <View style={{ position: "absolute", left: 0, right: 0, top: 0, height: `${KOPFBAND.bandHeight}mm`, backgroundColor: t.primaryColor, flexDirection: "row", alignItems: "center", paddingLeft: "25mm", paddingRight: "20mm" }}>
          {logo ? (
            <View style={{ backgroundColor: "#fff", borderRadius: "1.2mm", paddingVertical: "1.5mm", paddingHorizontal: "2.5mm" }}>
              {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf-Image kennt kein alt-Attribut */}
              <Image src={logo} style={{ maxHeight: "9mm", maxWidth: "45mm", objectFit: "contain" }} />
            </View>
          ) : (
            <Text style={{ color: "#fff", fontWeight: 700, fontSize: 14 }}>{company}</Text>
          )}
        </View>
        {buyer(KOPFBAND.blockTop)}
        {info(KOPFBAND.blockTop)}
      </>
    );

  // ACCENT_BANNER: Akzent
  return (
    <>
      <View style={{ position: "absolute", left: "25mm", top: `${AKZENT.headTop}mm`, flexDirection: "row", alignItems: "center" }}>
        {logo ? (
          // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf-Image kennt kein alt-Attribut
          <Image src={logo} style={{ maxHeight: "10mm", maxWidth: "40mm", objectFit: "contain", marginRight: "3mm" }} />
        ) : (
          <View style={{ width: "8mm", height: "8mm", borderRadius: "1.6mm", backgroundColor: t.primaryColor, alignItems: "center", justifyContent: "center", marginRight: "3mm" }}>
            <Text style={{ color: "#fff", fontWeight: 700, fontSize: 9 }}>{monogram(company)}</Text>
          </View>
        )}
        <Text style={{ fontWeight: 600, fontSize: 10 }}>{company}</Text>
      </View>
      {buyer(AKZENT.blockTop)}
      {info(AKZENT.blockTop)}
    </>
  );
}

/** Summenblock der Layout-Varianten – wie LayoutTotals in der Vorschau */
function PdfLayoutTotals({ m, t, totalsTop }: { m: RenderModel; t: TemplateConfig; totalsTop: number }) {
  const leiste = m.layout === "HORIZON";
  const band = m.layout === "COLOR_HEADER";
  const akzent = m.layout === "ACCENT_BANNER";
  return (
    <View wrap={false} style={{ flexDirection: "row", justifyContent: m.giroCode ? "space-between" : "flex-end", alignItems: "flex-end", marginTop: `${totalsTop}mm` }}>
      {m.giroCode ? (
        <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
          <Svg viewBox={`0 0 ${m.giroCode.length} ${m.giroCode.length}`} style={{ width: `${LEISTE.qrSize}mm`, height: `${LEISTE.qrSize}mm`, marginRight: "3mm" }}>
            <Path d={qrPath(m.giroCode)} fill={INK} />
          </Svg>
          <Text style={{ width: "28mm", fontSize: 7, lineHeight: 1.35, color: MUTED }}>{docTexts(m.language).giroHint}</Text>
        </View>
      ) : null}
      <View style={{ width: "80mm", fontSize: 9 }}>
        {m.totals.map((r) => (
          <View key={r.label} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: `${LAYOUT_TOTALS_ROW_MM}mm`, color: r.muted ? MUTED : INK }}>
            <Text>{r.label}</Text>
            <Text>{r.value}</Text>
          </View>
        ))}
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            marginTop: "1.2mm",
            paddingTop: "1.8mm",
            paddingBottom: band ? "1.8mm" : 0,
            paddingHorizontal: band ? "2.5mm" : 0,
            ...(leiste ? { borderTopWidth: 0.5 * MM, borderTopColor: t.secondaryColor } : {}),
            ...(band ? { borderRadius: "1mm", backgroundColor: grossFill(t) } : {}),
            color: INK,
            fontWeight: 700,
            fontSize: akzent ? 11 : 10,
          }}
        >
          <Text>{m.grossLabel}</Text>
          <Text style={{ color: accentText(t, band ? grossFill(t) : undefined) }}>{m.grossValue}</Text>
        </View>
        {m.estimate ? (
          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: "1mm", fontSize: 8, color: MUTED }}>
            <Text>{m.estimate.label}</Text>
            <Text>{m.estimate.value}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

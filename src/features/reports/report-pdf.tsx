import "server-only";
import { APP_NAME } from "@/lib/brand";
import path from "node:path";
import { Document, Font, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { formatCurrency, formatDate } from "@/lib/format";
import type { ExportRow } from "./export";

const fontFile = (w: number) => path.join(/* turbopackIgnore: true */ process.cwd(), "node_modules", "@fontsource", "inter", "files", `inter-latin-${w}-normal.woff`);
let registered = false;
export function registerFonts() {
  if (registered) return;
  Font.register({ family: "InterReport", fonts: [400, 600].map((w) => ({ src: fontFile(w), fontWeight: w })) });
  Font.registerHyphenationCallback((w) => [w]);
  registered = true;
}

export const INK = "#0f172a";
export const MUTED = "#64748b";
export const LINE = "#e2e8f0";
const s = StyleSheet.create({
  page: { fontFamily: "InterReport", fontSize: 9, color: INK, padding: "18mm 18mm 20mm" },
  row: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: LINE, paddingVertical: 4 },
});

/** Schlichter A4-Bericht für EÜR und UStVA: eine Zeile je Kennzahl bzw. EÜR-Zeile. */
export function ReportPdf({ title, company, rows, notes }: { title: string; company: string; rows: ExportRow[]; notes: string[] }) {
  registerFonts();
  const sections = [...new Set(rows.map((r) => r.section))];
  return (
    <Document title={title} author={company} creator={APP_NAME} language="de-DE">
      <Page size="A4" style={s.page}>
        <Text style={{ fontSize: 8, color: MUTED }}>{company}</Text>
        <Text style={{ fontSize: 15, fontWeight: 600, marginTop: 4, marginBottom: 14 }}>{title}</Text>
        {sections.map((section) => (
          <View key={section} style={{ marginBottom: 14 }}>
            <Text minPresenceAhead={40} style={{ fontSize: 8, fontWeight: 600, color: MUTED, textTransform: "uppercase", letterSpacing: 0.4, marginBottom: 4 }}>{section}</Text>
            {rows
              .filter((r) => r.section === section)
              .map((r, i) => {
                const strong = /^Summe|^Vorläufiger|Kz 83/.test(r.label) || r.ref === "Kz 83";
                const sub = r.label.startsWith("  ");
                return (
                  <View key={i} style={[s.row, strong ? { borderTopWidth: 1, borderTopColor: INK } : {}]}>
                    <Text style={{ width: 62, color: MUTED }}>{r.ref}</Text>
                    <Text style={{ flex: 1, paddingRight: 8, color: sub ? MUTED : INK, fontWeight: strong ? 600 : 400 }}>{r.label.trim()}</Text>
                    <Text style={{ width: 90, textAlign: "right", fontWeight: strong ? 600 : 400, color: sub ? MUTED : INK }}>{r.amount === null ? "" : formatCurrency(r.amount)}</Text>
                  </View>
                );
              })}
          </View>
        ))}
        {notes.map((n) => (
          <Text key={n} style={{ fontSize: 7.5, color: MUTED, marginTop: 4 }}>
            {n}
          </Text>
        ))}
        <Text fixed style={{ position: "absolute", left: "18mm", right: "18mm", bottom: "10mm", fontSize: 7, color: MUTED }} render={({ pageNumber, totalPages }) => `Erstellt am ${formatDate(new Date())} · Seite ${pageNumber} von ${totalPages} · keine Steuerberatung`} />
      </Page>
    </Document>
  );
}

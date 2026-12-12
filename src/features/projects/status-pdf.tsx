import "server-only";
import { Document, Page, Text, View } from "@react-pdf/renderer";
import { APP_NAME } from "@/lib/brand";
import { formatDate } from "@/lib/format";
import { INK, LINE, MUTED, registerFonts } from "@/features/reports/report-pdf";
import { restText, type StatusReport } from "./status-report";

const num = (n: number) => n.toLocaleString("de-DE", { maximumFractionDigits: 2 });
const COL = { offered: 70, tracked: 70, rest: 110 };

/** Projektstand für den Kunden als schlichtes A4: je Angebot eine Tabelle Abschnitt, angeboten, erfasst, Rest. */
export function StatusPdf({ report, company }: { report: StatusReport; company: string }) {
  registerFonts();
  const cell = { textAlign: "right" as const };
  return (
    <Document title={`Projektstand ${report.project}`} author={company} creator={APP_NAME} language="de-DE">
      <Page size="A4" style={{ fontFamily: "InterReport", fontSize: 9, color: INK, padding: "18mm 18mm 20mm" }}>
        <Text style={{ fontSize: 8, color: MUTED }}>{company}</Text>
        <Text style={{ fontSize: 15, fontWeight: 600, marginTop: 4 }}>Projektstand {report.project}</Text>
        <Text style={{ color: MUTED, marginTop: 2, marginBottom: 14 }}>
          {report.customer} · Stand {formatDate(report.date)}
        </Text>
        {report.quotes.map((q) => (
          <View key={q.number} style={{ marginBottom: 14 }}>
            <Text style={{ fontWeight: 600, marginBottom: 4 }}>
              Angebot {q.number} vom {formatDate(q.date)}
            </Text>
            <View style={{ flexDirection: "row", borderBottomWidth: 1, borderBottomColor: INK, paddingBottom: 3, color: MUTED, fontSize: 8 }}>
              <Text style={{ flex: 1 }}>Abschnitt</Text>
              <Text style={{ width: COL.offered, ...cell }}>angeboten</Text>
              <Text style={{ width: COL.tracked, ...cell }}>erfasst</Text>
              <Text style={{ width: COL.rest, ...cell }}>Rest</Text>
            </View>
            {q.rows.map((r) => (
              <View key={r.key} style={{ flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: LINE, paddingVertical: 4 }}>
                <Text style={{ flex: 1, paddingRight: 8 }}>
                  {r.key} {r.title}
                </Text>
                <Text style={{ width: COL.offered, ...cell }}>
                  {num(r.offered)} {r.unit}
                </Text>
                <Text style={{ width: COL.tracked, ...cell }}>
                  {num(r.tracked)} {r.unit}
                </Text>
                <Text style={{ width: COL.rest, ...cell, fontWeight: r.rest < 0 ? 600 : 400 }}>{restText(r.rest, r.unit)}</Text>
              </View>
            ))}
          </View>
        ))}
        <View style={{ flexDirection: "row", borderTopWidth: 1, borderTopColor: INK, paddingTop: 4, fontWeight: 600 }}>
          <Text style={{ flex: 1 }}>Insgesamt</Text>
          <Text style={{ width: COL.offered, ...cell }}>{num(report.total.offered)} h</Text>
          <Text style={{ width: COL.tracked, ...cell }}>{num(report.total.tracked)} h</Text>
          <Text style={{ width: COL.rest, ...cell }}>{restText(report.total.rest, "h")}</Text>
        </View>
        <Text style={{ fontSize: 7.5, color: MUTED, marginTop: 10 }}>Tage sind mit 8 Stunden gerechnet. Erfasst heißt geleistet, nicht unbedingt schon abgerechnet. Dieser Stand ist keine Rechnung.</Text>
      </Page>
    </Document>
  );
}

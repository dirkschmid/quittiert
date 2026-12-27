import "server-only";
import { APP_NAME } from "@/lib/brand";
import { Document, Image, Page, Text, View } from "@react-pdf/renderer";
import { formatCurrency, formatDate } from "@/lib/format";
import { DUNNING_LEVELS, dunningLetter, type DunningTextInput } from "@/lib/dunning";
import { formatIban } from "@/lib/validation";
import type { RenderModel } from "@/features/templates/render-model";
import type { TemplateConfig } from "@/features/templates/types";
import { accentText } from "@/features/templates/layouts";
import { PdfFooter, registerTemplateFonts } from "@/features/templates/pdf-document";

const INK = "#1f2937";
const MUTED = "#6b7280";
const HAIRLINE = "#e5e7eb";

/**
 * Zahlungserinnerung / Mahnung im Design der Rechnungsvorlage (DIN 5008 Form B):
 * gleicher Briefkopf, gleiche Anschrift und Fußzeile wie die Rechnung, eigener Brieftext und Forderungsaufstellung.
 */
export function DunningPdf({
  template: t,
  model: m,
  text,
  customerNumber,
  iban,
}: {
  template: TemplateConfig;
  model: RenderModel;
  text: DunningTextInput & { issuedAt: string };
  customerNumber: string | null;
  iban: string | null;
}) {
  registerTemplateFonts();
  const { intro, closing } = dunningLetter(text);
  const title = DUNNING_LEVELS[text.level].title;
  const logo = t.logoUrl && /^data:image\/(png|jpeg);/.test(t.logoUrl) ? t.logoUrl : null;
  const logoPos = t.logoPosition === "LEFT" ? { left: "25mm" } : t.logoPosition === "RIGHT" ? { right: "20mm" } : { left: `${105 - t.logoWidth / 2}mm` };
  const info: [string, string][] = [
    ["Datum", formatDate(text.issuedAt)],
    ["Rechnungsnr.", text.invoiceNumber],
    ["Rechnungsdatum", formatDate(text.invoiceDate)],
    ...(customerNumber ? ([["Kundennr.", customerNumber]] as [string, string][]) : []),
    ...(text.originalDueDate ? ([["Ursprünglich fällig", formatDate(text.originalDueDate)]] as [string, string][]) : []),
  ];
  const rows: { label: string; value: string; muted?: boolean }[] = [
    { label: `Rechnung ${text.invoiceNumber} vom ${formatDate(text.invoiceDate)}`, value: formatCurrency(text.gross) },
    ...(text.paid > 0 ? [{ label: "abzüglich bereits erhaltener Zahlungen", value: `−${formatCurrency(text.paid)}`, muted: true }] : []),
    { label: "Offener Rechnungsbetrag", value: formatCurrency(text.open) },
    ...(text.earlierFees > 0 ? [{ label: "Mahngebühren aus früheren Schreiben", value: formatCurrency(text.earlierFees) }] : []),
    ...(text.fee > 0 ? [{ label: "Mahngebühr", value: formatCurrency(text.fee) }] : []),
  ];

  return (
    <Document title={`${title} ${text.invoiceNumber}`} author={m.senderLine.split(" · ")[0]} creator={APP_NAME} language="de-DE">
      <Page size="A4" style={{ fontFamily: t.fontFamily, fontSize: 9.5, color: INK, lineHeight: 1.45, paddingTop: "20mm", paddingLeft: "25mm", paddingRight: "20mm", paddingBottom: `${m.footerReserveMm}mm` }}>
        {t.showFoldMarks && (
          <>
            <View style={{ position: "absolute", left: 0, top: "105mm", width: "5mm", borderTopWidth: 0.7, borderTopColor: "#9ca3af" }} />
            <View style={{ position: "absolute", left: 0, top: "148.5mm", width: "7mm", borderTopWidth: 0.7, borderTopColor: "#9ca3af" }} />
            <View style={{ position: "absolute", left: 0, top: "210mm", width: "5mm", borderTopWidth: 0.7, borderTopColor: "#9ca3af" }} />
          </>
        )}
        <View style={{ position: "absolute", top: "12mm", ...logoPos }}>
          {logo ? (
            // eslint-disable-next-line jsx-a11y/alt-text -- react-pdf-Image kennt kein alt-Attribut
            <Image src={logo} style={{ width: `${t.logoWidth}mm`, maxHeight: "26mm", objectFit: "contain" }} />
          ) : (
            <Text style={{ color: t.primaryColor, fontWeight: 700, fontSize: Math.max(12, t.logoWidth / 3) }}>{m.senderLine.split(" · ")[0]}</Text>
          )}
        </View>
        <View style={{ position: "absolute", left: "25mm", top: "45mm", width: "80mm", height: "45mm" }}>
          {t.showSenderLine && (
            <Text style={{ position: "absolute", top: "10.5mm", left: 0, right: "3mm", fontSize: 6.5, color: MUTED, borderBottomWidth: 0.5, borderBottomColor: HAIRLINE, paddingBottom: 1.5 }}>{m.senderLine}</Text>
          )}
          <View style={{ position: "absolute", top: "17.7mm", left: 0, right: "3mm", fontSize: 10, lineHeight: 1.35 }}>
            {m.buyerLines.map((l, i) => (
              <Text key={i}>{l}</Text>
            ))}
          </View>
        </View>
        <View style={{ position: "absolute", left: "125mm", top: "50mm", right: "20mm", fontSize: 8.5 }}>
          {info.map(([k, v], i) => (
            <View key={k} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 1.4 }}>
              <Text style={{ color: MUTED }}>{k}</Text>
              <Text style={{ fontWeight: i === 1 ? 600 : 400 }}>{v}</Text>
            </View>
          ))}
        </View>

        <View style={{ height: "83.4mm" }} />
        <Text style={{ fontSize: 15, fontWeight: 700, color: t.primaryColor, marginBottom: "5mm" }}>{title}</Text>
        <Text style={{ marginBottom: "1.5mm" }}>{m.salutation}</Text>
        <Text style={{ marginBottom: "6mm" }}>{intro}</Text>

        <View wrap={false} style={{ marginBottom: "6mm" }}>
          {rows.map((r) => (
            <View key={r.label} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: "1.6mm", borderBottomWidth: 0.5, borderBottomColor: HAIRLINE, color: r.muted ? MUTED : INK }}>
              <Text>{r.label}</Text>
              <Text>{r.value}</Text>
            </View>
          ))}
          <View style={{ flexDirection: "row", justifyContent: "space-between", paddingTop: "2.5mm", marginTop: "1mm", borderTopWidth: 1.7, borderTopColor: t.secondaryColor, fontWeight: 700, fontSize: 10.5 }}>
            <Text>Zu zahlen bis {formatDate(text.dueDate)}</Text>
            <Text style={{ color: accentText(t) }}>{formatCurrency(text.totalDue)}</Text>
          </View>
        </View>

        <Text style={{ marginBottom: "3mm" }}>{closing}</Text>
        {iban && (
          <Text style={{ marginBottom: "3mm" }}>
            Bankverbindung: IBAN {formatIban(iban)} · Verwendungszweck: {text.invoiceNumber}
          </Text>
        )}
        <View wrap={false}>
          <Text style={{ marginTop: "3mm" }}>{text.informal ? "Viele Grüße" : "Mit freundlichen Grüßen"}</Text>
          <Text style={{ marginTop: "1mm", fontWeight: 500 }}>{m.signature}</Text>
        </View>

        <PdfFooter m={m} t={t} />
      </Page>
    </Document>
  );
}

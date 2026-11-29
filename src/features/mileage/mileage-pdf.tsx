import "server-only";
import { APP_NAME } from "@/lib/brand";
import path from "node:path";
import { Document, Font, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { formatCurrency, formatDate } from "@/lib/format";

const fontFile = (w: number) => path.join(/* turbopackIgnore: true */ process.cwd(), "node_modules", "@fontsource", "inter", "files", `inter-latin-${w}-normal.woff`);
let registered = false;
function registerFonts() {
  if (registered) return;
  Font.register({ family: "InterMileage", fonts: [400, 600].map((w) => ({ src: fontFile(w), fontWeight: w })) });
  Font.registerHyphenationCallback((w) => [w]);
  registered = true;
}

const INK = "#0f172a";
const MUTED = "#64748b";
const LINE = "#e2e8f0";
const s = StyleSheet.create({
  page: { fontFamily: "InterMileage", fontSize: 10, color: INK, padding: "20mm 20mm 22mm" },
  row: { flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: LINE, paddingVertical: 6 },
  label: { width: 150, color: MUTED },
  value: { flex: 1 },
});

export type MileagePdfData = {
  number: string;
  issuer: { name: string; owner: string | null; street: string; zip: string; city: string; taxId: string | null };
  trip: { date: string; startLocation: string; endLocation: string; purpose: string; kilometers: number; ratePerKm: number; totalAmount: number };
  /** Zeitpunkt der Erstellung (ISO), steht im Beleg und in den Metadaten */
  createdAt: string;
};

const km = (v: number) => `${v.toLocaleString("de-DE", { maximumFractionDigits: 1 })} km`;
const rate = (v: number) => `${v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € je km`;

/**
 * Eigenbeleg für eine betriebliche Fahrt mit dem privaten Fahrzeug (Kilometerpauschale).
 * Enthält alles, was ein Eigenbeleg braucht: Aussteller, fortlaufende Nummer, Datum und Anlass der Fahrt,
 * Strecke, Kilometer, Satz, Betrag, Grund für den Eigenbeleg und Platz für die Unterschrift.
 */
export function MileagePdf({ number, issuer, trip, createdAt }: MileagePdfData) {
  registerFonts();
  const created = new Date(createdAt);
  const rows: [string, string][] = [
    ["Datum der Fahrt", formatDate(trip.date)],
    ["Start", trip.startLocation],
    ["Ziel", trip.endLocation],
    ["Betrieblicher Anlass", trip.purpose],
    ["Gefahrene Kilometer", km(trip.kilometers)],
    ["Kilometersatz", rate(trip.ratePerKm)],
  ];
  return (
    <Document title={`Eigenbeleg ${number}`} author={issuer.name} subject="Eigenbeleg Fahrtkosten (Kilometerpauschale)" creator={APP_NAME} language="de-DE">
      <Page size="A4" style={s.page}>
        <Text style={{ fontSize: 9, color: MUTED }}>
          {[issuer.name, issuer.owner, issuer.street, `${issuer.zip} ${issuer.city}`.trim()].filter(Boolean).join(" · ")}
        </Text>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginTop: 18, marginBottom: 4 }}>
          <Text style={{ fontSize: 18, fontWeight: 600 }}>Eigenbeleg Fahrtkosten</Text>
          <Text style={{ fontSize: 10, fontWeight: 600 }}>Nr. {number}</Text>
        </View>
        <Text style={{ color: MUTED, marginBottom: 18 }}>Kilometerpauschale für eine betriebliche Fahrt mit dem privaten Fahrzeug</Text>

        {rows.map(([label, value]) => (
          <View key={label} style={s.row}>
            <Text style={s.label}>{label}</Text>
            <Text style={s.value}>{value}</Text>
          </View>
        ))}
        <View style={[s.row, { borderTopWidth: 1, borderTopColor: INK, borderBottomWidth: 0, marginTop: 2 }]}>
          <Text style={[s.label, { color: INK, fontWeight: 600 }]}>Betrag</Text>
          <Text style={[s.value, { fontWeight: 600 }]}>
            {formatCurrency(trip.totalAmount)} ({km(trip.kilometers)} × {rate(trip.ratePerKm)})
          </Text>
        </View>

        <View style={{ marginTop: 22, gap: 4 }}>
          <Text style={{ fontWeight: 600 }}>Grund für den Eigenbeleg</Text>
          <Text style={{ color: MUTED }}>
            Für die Nutzung des privaten Fahrzeugs gibt es keine Fremdrechnung. Angesetzt ist der pauschale Kilometersatz für
            betrieblich veranlasste Fahrten (§ 9 Abs. 1 Satz 3 Nr. 4a EStG, für Betriebsausgaben entsprechend). Der Betrag
            enthält keine Vorsteuer.
          </Text>
          <Text style={{ color: MUTED }}>Buchung: SKR03 4673 Reisekosten Fahrtkosten, Aufwand am Tag der Fahrt.</Text>
        </View>

        <View style={{ flexDirection: "row", gap: 32, marginTop: 56 }}>
          <View style={{ flex: 1, borderTopWidth: 0.5, borderTopColor: MUTED, paddingTop: 4 }}>
            <Text style={{ fontSize: 8, color: MUTED }}>Ort, Datum</Text>
          </View>
          <View style={{ flex: 1, borderTopWidth: 0.5, borderTopColor: MUTED, paddingTop: 4 }}>
            <Text style={{ fontSize: 8, color: MUTED }}>Unterschrift {issuer.owner ?? issuer.name}</Text>
          </View>
        </View>

        <Text fixed style={{ position: "absolute", left: "20mm", right: "20mm", bottom: "10mm", fontSize: 7, color: MUTED }}>
          {`Erstellt am ${formatDate(created)} um ${created.toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" })} Uhr mit ${APP_NAME}. Unveränderbar archiviert; die Prüfsumme (SHA-256) steht am Beleg in der App.${issuer.taxId ? ` Steuernummer ${issuer.taxId}.` : ""}`}
        </Text>
      </Page>
    </Document>
  );
}

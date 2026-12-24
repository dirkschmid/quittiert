import { GIFT_ACCOUNT, GIFT_LIMIT, GWG_ACCOUNT, GWG_LIMIT, PRIVATE_INSURANCE } from "./skr03";
import type { HelpId } from "./help";

/**
 * Hinweise beim Zuordnen eines Belegs: typische Stolpersteine, die Freelancer ohne Steuerwissen nicht kennen.
 * Reine Funktion, damit sie im Formular live mitläuft und sich testen lässt. Die App entscheidet nichts,
 * sie sagt nur, was zu prüfen ist.
 */
export type ReceiptHintId = "foreign-currency" | "reverse-charge" | "gwg-over-limit" | "fuel-with-trips" | "fuel-private-car" | "private-insurance" | "insurance" | "private-share" | "entertainment" | "gift";

export type ReceiptHint = {
  id: ReceiptHintId;
  /** warn = sollte man sich ansehen, info = gut zu wissen */
  tone: "warn" | "info";
  title: string;
  text: string;
  help?: HelpId;
  /** Optionaler Link (z. B. zu den Fahrten) */
  link?: { label: string; href: string };
};

export type ReceiptHintInput = {
  account: string;
  /** Was als Ausgabe zählt: netto, bei Kleinunternehmern brutto */
  cost: number;
  supplier: string;
  /** Erkannter Text des Belegs (OCR, PDF-Text oder E-Rechnung) */
  text: string;
  /** Gibt es erfasste Fahrten mit Kilometerpauschale? */
  hasTrips: boolean;
  /** Der Beleg lautet nicht auf Euro (aus dem erkannten Text) und der eingetragene Bruttobetrag */
  foreign?: { amount: number; currency: string } | null;
  gross?: number;
  smallBusiness?: boolean;
  /** Steuersatz ist 0 % (nur dann ist Reverse Charge möglich) */
  zeroRate?: boolean;
  /** Gewählter Sitz des Anbieters bei Reverse Charge */
  reverseCharge?: "" | "EU" | "NON_EU" | "NONE";
  /** Gespeicherter Beleg (für „Als Anlage erfassen“) und ggf. schon angelegte Anlage */
  receiptId?: string;
  asset?: { id: string; name: string } | null;
};

/** Vermerke für Reverse Charge auf Eingangsrechnungen, deutsch und englisch (z. B. Adobe, Google, Meta aus Irland). */
export const REVERSE_CHARGE = /reverse[\s-]?charge|steuerschuldnerschaft des leistungsempfängers|§\s*13b\s*ustg|vat (is )?reverse[\s-]?charged|tax to be (paid|accounted for|self-assessed) by the (recipient|customer)|autoliquidation|art\.?\s*196 (der )?(mwstsystrl|richtlinie|directive)/i;
/** Steht eine USt-IdNr. aus einem anderen EU-Land im Text? (z. B. IE6388047V) */
export const hasForeignEuVatId = (text: string) =>
  /\b(ATU\d{8}|(BE|BG|CY|CZ|DK|EE|EL|ES|FI|FR|HR|HU|IE|IT|LT|LU|LV|MT|NL|PL|PT|RO|SE|SI|SK)(?=[A-Z0-9]*\d{5})[A-Z0-9]{8,12})\b/.test(text);
const FUEL = /tankstelle|aral|shell|esso|total ?energies|\bjet\b|diesel|super e10|benzin|kraftstoff|ladesäule|e-tankstelle/i;

export function receiptHints(input: ReceiptHintInput): ReceiptHint[] {
  const { account, cost, supplier, text, hasTrips } = input;
  const all = `${supplier}\n${text}`;
  const hints: ReceiptHint[] = [];

  // Verschwindet, sobald ein anderer Betrag eingetragen ist: Dann ist umgerechnet
  if (input.foreign && (!input.gross || input.gross === input.foreign.amount)) {
    const total = `${input.foreign.amount.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${input.foreign.currency}`;
    hints.push({
      id: "foreign-currency",
      tone: "warn",
      title: `Betrag nicht in Euro: ${total}`,
      text: "Trag den Betrag in Euro ein, der dir abgebucht wurde. Er steht auf dem Konto- oder Kartenauszug.",
    });
  }

  const reverse = input.reverseCharge ?? "";
  if (input.smallBusiness) {
    if (REVERSE_CHARGE.test(all))
      hints.push({
        id: "reverse-charge",
        tone: "warn",
        title: "Reverse Charge: Steuer fällt bei dir an",
        text: "Der Anbieter berechnet keine deutsche Umsatzsteuer. Auch als Kleinunternehmer musst du sie anmelden und zahlen. Die App rechnet das nicht, bitte mit deinem Finanzamt oder einer Steuerberatung klären.",
        help: "reverse-charge-eingang",
      });
  } else if (input.zeroRate && (reverse === "EU" || reverse === "NON_EU")) {
    hints.push({
      id: "reverse-charge",
      tone: "info",
      title: "Kommt in die Voranmeldung",
      text: "Du meldest 19 % Steuer auf den Betrag an und ziehst sie zugleich als Vorsteuer ab. Unterm Strich zahlst du dafür nichts.",
      help: "reverse-charge-eingang",
    });
  } else if (REVERSE_CHARGE.test(all) && reverse !== "NONE") {
    hints.push({
      id: "reverse-charge",
      tone: "warn",
      title: "Reverse Charge auf dem Beleg",
      text: input.zeroRate
        ? "Wähl oben, wo der Anbieter sitzt. Erst dann steht der Beleg richtig in der Voranmeldung."
        : "Der Anbieter berechnet keine deutsche Umsatzsteuer. Stell den Steuersatz auf 0 % und wähl dann, wo der Anbieter sitzt.",
      help: "reverse-charge-eingang",
    });
  }

  if (input.asset)
    hints.push({
      id: "gwg-over-limit",
      tone: "info",
      title: `Als Anlage erfasst: ${input.asset.name}`,
      text: "Der Kaufpreis zählt nicht sofort als Ausgabe, sondern über die Nutzungsdauer als Abschreibung (AfA).",
      help: "gwg",
      link: { label: "Zur Anlage", href: `/anlagen#${input.asset.id}` },
    });
  else if (account === GWG_ACCOUNT && cost > GWG_LIMIT)
    hints.push({
      id: "gwg-over-limit",
      tone: "warn",
      title: "Über 800 €: Abschreibung nötig",
      text: "Geräte über 800 € netto setzt du über mehrere Jahre ab, nicht auf einmal. Erfass das Gerät als Anlage; die App verteilt den Kaufpreis dann als Abschreibung (AfA) auf die Nutzungsdauer.",
      help: "gwg",
      ...(input.receiptId ? { link: { label: "Als Anlage erfassen", href: `/anlagen?beleg=${input.receiptId}` } } : {}),
    });

  const fuel = account === "4530" || FUEL.test(all);
  if (fuel && hasTrips)
    hints.push({
      id: "fuel-with-trips",
      tone: "warn",
      title: "Tanken und Kilometerpauschale",
      text: "Du rechnest Fahrten mit 0,30 € je km ab. Damit ist das Tanken für dieses Auto schon abgegolten. Zählt der Beleg zum selben Auto, gehört er nicht zusätzlich in die Ausgaben.",
      help: "kilometerpauschale",
      link: { label: "Fahrten ansehen", href: "/fahrten" },
    });
  else if (fuel)
    hints.push({
      id: "fuel-private-car",
      tone: "info",
      title: "Privates Auto?",
      text: "Für ein privates Auto rechnest du betriebliche Fahrten meist einfacher mit 0,30 € je km ab, statt Tankbelege zu sammeln.",
      help: "kilometerpauschale",
      link: { label: "Fahrt erfassen", href: "/fahrten?neu" },
    });

  if (PRIVATE_INSURANCE.test(all))
    hints.push({
      id: "private-insurance",
      tone: "warn",
      title: "Sieht nach privater Versicherung aus",
      text: "Kranken-, Renten-, Lebens- oder Hausratversicherung sind keine Betriebsausgaben. Sie gehören in deine Einkommensteuererklärung, nicht in die Buchhaltung.",
      help: "versicherungen",
    });
  else if (account === "4360")
    hints.push({ id: "insurance", tone: "info", title: "Nur betriebliche Versicherungen", text: "Zum Beispiel die Berufshaftpflicht. Private Policen gehören nicht hierher.", help: "versicherungen" });

  if (account === "4920" || account === "4925")
    hints.push({
      id: "private-share",
      tone: "info",
      title: "Privat mitgenutzt?",
      text: "Nur den betrieblichen Anteil ansetzen. Trag den Anteil als Betrag ein und notier den Prozentsatz in der Notiz.",
      help: "privatanteil",
    });

  if (account === "4650")
    hints.push({
      id: "entertainment",
      tone: "info",
      title: "Geschäftsessen",
      text: "Nur Essen mit Geschäftspartnern, dein eigenes Essen allein zählt nicht. Anlass und Gäste sind Pflicht; 70 % sind absetzbar.",
      help: "bewirtung",
    });

  if (account === GIFT_ACCOUNT)
    hints.push(
      cost > GIFT_LIMIT
        ? {
            id: "gift",
            tone: "warn",
            title: "Über 50 €: je Person prüfen",
            text: "Absetzbar ist ein Geschenk nur, wenn die Person im Jahr insgesamt höchstens 50 € bekommt. Ist der Beleg für mehrere Empfänger, notier sie mit Betrag. Bekommt eine Person mehr, zählt ihr Geschenk gar nicht, auch nicht die ersten 50 €.",
            help: "geschenke",
          }
        : {
            id: "gift",
            tone: "info",
            title: "Geschenk an Kunden",
            text: "Absetzbar bis 50 € je Person und Jahr. Notier, wer das Geschenk bekommen hat: Das Finanzamt will den Empfänger sehen.",
            help: "geschenke",
          },
    );

  return hints;
}

/** Bewirtung (4650): ohne Anlass und Teilnehmer erkennt das Finanzamt den Beleg nicht an. */
export function entertainmentProblems(account: string, occasion: string, guests: string): Record<string, string[]> {
  if (account !== "4650") return {};
  const p: Record<string, string[]> = {};
  if (!occasion.trim()) p.entertainmentOccasion = ["Bitte den Anlass eintragen, z. B. Projektbesprechung"];
  if (!guests.trim()) p.entertainmentGuests = ["Bitte die Gäste eintragen, z. B. Anna Muster (Muster GmbH)"];
  return p;
}

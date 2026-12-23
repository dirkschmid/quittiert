import { createHash } from "node:crypto";
import { z } from "zod";
import type { ParsedTransaction } from "@/lib/bank-import/types";

/**
 * Vivid Business API v1 (https://api.prime.vivid.money/sme-integration/docs/), nur lesend: Konten und gebuchte Umsätze
 * der letzten 90 Tage. Fehlermeldungen enthalten nie den Schlüssel oder die Antwort der Bank.
 */
const BASE = "https://api.prime.vivid.money/sme-integration/api/v1";
const PAGE = 500;
const MAX_PAGES = 40;
const TIMEOUT_MS = 20_000;
const MAX_WAIT_S = 30;

export const VIVID_KEY_RE = /^vivid_sk_v\d+_[\w.~+/=-]{8,400}$/;
export type BankTransactionFromApi = ParsedTransaction & { hash: string };

/** Fehler mit Text für die Oberfläche; `permanent`: Ein neuer Versuch hilft erst nach einer Änderung */
export class BankApiError extends Error {
  constructor(message: string, readonly permanent = false) {
    super(message);
  }
}

const NEW_KEY = "Leg in Vivid Business einen neuen API-Schlüssel an und trag ihn unter Einstellungen › Bank ein.";
const ERRORS: Record<string, string> = {
  invalid_key: `Vivid kennt diesen API-Schlüssel nicht. ${NEW_KEY}`,
  key_revoked: `Der API-Schlüssel wurde in Vivid gelöscht. ${NEW_KEY}`,
  key_expired: `Der API-Schlüssel ist abgelaufen. ${NEW_KEY}`,
  address_not_allowed: "Der API-Schlüssel ist auf andere IP-Adressen beschränkt. Erlaub die Adresse deines Servers oder leg einen Schlüssel ohne Beschränkung an.",
  scope_denied: "Dem API-Schlüssel fehlen Rechte. Er braucht accounts:read und transactions:read.",
  tariff_unavailable: "Dein Vivid-Tarif enthält keinen API-Zugang. Den gibt es in den bezahlten Tarifen.",
  user_not_in_entity: `Der API-Schlüssel gehört zu keiner aktiven Person im Unternehmen mehr. ${NEW_KEY}`,
  issuer_not_permitted: "Wer den API-Schlüssel angelegt hat, darf in Vivid keine API-Schlüssel mehr verwalten.",
  entity_inactive: "Vivid lässt den API-Zugang für dein Unternehmen gerade nicht zu. Wende dich an den Support von Vivid.",
  feature_unavailable: "Vivid bietet diese Abfrage für dein Unternehmen nicht an. Wende dich an den Support von Vivid.",
};

const nullable = z.string().nullish();
const accountsSchema = z.object({
  accounts: z.array(z.object({ id: z.string(), currency: z.string(), account_details: z.array(z.object({ iban: nullable, type: nullable })).nullish() })),
});
const transactionSchema = z.object({
  id: z.string().min(1),
  account_id: z.string(),
  type: z.string(),
  state: z.string(),
  amount: z.string().regex(/^-?\d+(\.\d+)?$/),
  currency: z.string(),
  original_amount: nullable,
  original_currency: nullable,
  show_at: nullable,
  created_at: z.string(),
  merchant: z.object({ name: nullable }).nullish(),
  counterparty: z.object({ name: nullable, account_number: nullable }).nullish(),
  reference: nullable,
});
export type VividTransaction = z.infer<typeof transactionSchema>;
const pageSchema = z.object({ transactions: z.array(transactionSchema), next_cursor: nullable });
const errorSchema = z.object({ errors: z.array(z.object({ code: z.string() })) });

const TYPE_LABEL: Record<string, string> = { card_payment: "Kartenzahlung", card_refund: "Erstattung auf Karte", atm: "Bargeld", exchange: "Währungstausch", fee: "Gebühr" };
const berlinDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" });

export function mapVividTransaction(t: VividTransaction, iban: string | null): BankTransactionFromApi {
  const account = t.counterparty?.account_number?.replace(/\s/g, "").toUpperCase() ?? "";
  // Zahlung in anderer Währung: Betrag mit angeben, damit der Beleg in Dollar dazu wiederzufinden ist
  const original = t.original_amount && t.original_currency && t.original_currency !== t.currency ? `${Math.abs(Number(t.original_amount)).toLocaleString("de-DE", { minimumFractionDigits: 2 })} ${t.original_currency}` : "";
  return {
    hash: createHash("sha256").update(`vivid|${t.id}`).digest("hex"),
    date: berlinDay.format(new Date(t.show_at ?? t.created_at)),
    valueDate: null,
    amount: Number(t.amount),
    currency: t.currency,
    counterpartyName: t.counterparty?.name?.trim() || t.merchant?.name?.trim() || null,
    counterpartyIban: /^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(account) ? account : null,
    purpose: [t.reference?.trim() || TYPE_LABEL[t.type], original].filter(Boolean).join(" · ").slice(0, 500),
    bankReference: t.id,
    accountIban: iban,
  };
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;
const wait = (s: number) => new Promise((r) => setTimeout(r, s * 1000));

async function call(apiKey: string, route: string, body: unknown, fetcher: Fetch): Promise<unknown> {
  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetcher(`${BASE}/${route}`, {
        method: "POST",
        headers: { Authorization: apiKey, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new BankApiError("Vivid ist gerade nicht erreichbar. quittiert versucht es später noch einmal.");
    }
    if (res.ok) return res.json().catch(() => null);
    if (res.status === 429 && attempt < 2) {
      await wait(Math.min(Math.max(Number(res.headers.get("retry-after")) || 1, 0), MAX_WAIT_S));
      continue;
    }
    const code = errorSchema.safeParse(await res.json().catch(() => null)).data?.errors[0]?.code ?? "";
    if (ERRORS[code]) throw new BankApiError(ERRORS[code], true);
    if (res.status === 401 || res.status === 403) throw new BankApiError(`Vivid lehnt den API-Schlüssel ab. ${NEW_KEY}`, true);
    throw new BankApiError(`Vivid konnte die Umsätze gerade nicht liefern (Fehler ${res.status}). quittiert versucht es später noch einmal.`);
  }
}

function read<T>(schema: z.ZodType<T>, data: unknown): T {
  const r = schema.safeParse(data);
  if (!r.success) throw new BankApiError("Vivid hat eine Antwort geschickt, die quittiert nicht versteht. Es wurde nichts übernommen.");
  return r.data;
}

/** Alle gebuchten Euro-Umsätze der letzten 90 Tage. Vorgemerkte ändern sich noch und kommen, sobald sie gebucht sind. */
export async function fetchVividTransactions(apiKey: string, fetcher: Fetch = fetch): Promise<{ accounts: number; transactions: BankTransactionFromApi[] }> {
  const accounts = read(accountsSchema, await call(apiKey, "accounts/current/list", {}, fetcher)).accounts.filter((a) => a.currency === "EUR");
  if (!accounts.length) throw new BankApiError("Mit diesem API-Schlüssel ist kein Euro-Konto sichtbar. Prüf in Vivid die Rechte der Person, die ihn angelegt hat.", true);
  const ibans = new Map(accounts.map((a) => [a.id, (a.account_details?.find((d) => d.type === "local" && d.iban) ?? a.account_details?.find((d) => d.iban))?.iban?.replace(/\s/g, "") ?? null]));
  const byId = new Map<string, VividTransaction>();
  let cursor: string | null = null;
  for (let page = 0; ; page++) {
    if (page >= MAX_PAGES) throw new BankApiError("Vivid liefert mehr Umsätze, als quittiert auf einmal abruft. Es wurde nichts übernommen.");
    const p: z.infer<typeof pageSchema> = read(pageSchema, await call(apiKey, "transactions/list", { account_ids: [...ibans.keys()], limit: PAGE, ...(cursor ? { cursor } : {}) }, fetcher));
    for (const t of p.transactions) byId.set(t.id, t);
    if (!p.next_cursor) break;
    cursor = p.next_cursor;
  }
  const transactions = [...byId.values()]
    .filter((t) => t.state === "completed" && t.currency === "EUR" && Number(t.amount) !== 0)
    .map((t) => mapVividTransaction(t, ibans.get(t.account_id) ?? null))
    .sort((a, b) => a.date.localeCompare(b.date));
  return { accounts: accounts.length, transactions };
}

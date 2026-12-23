import { describe, expect, it, vi } from "vitest";
import { fetchVividTransactions } from "../bank-api/vivid";

const KEY = "vivid_sk_v1_geheim12345";
const account = (id: string, currency = "EUR") => ({ id, name: "", currency, state: "active", balance: null, account_details: [{ iban: "LU12", type: "international" }, { iban: "DE02 1203 0000 0000 2020 51", type: "local" }] });
const tx = (id: string, p: object = {}) => ({
  id, account_id: "k1", type: "transfer", state: "completed", amount: "200.00", currency: "EUR", original_amount: null, original_currency: null, show_at: "2026-11-02T23:30:00Z", created_at: "2026-11-03T08:00:00Z",
  merchant: null, counterparty: { name: "Kunde GmbH", account_number: "DE89370400440532013000", bank_code: null }, reference: "Rechnung 20261101-2", neues_feld: 1, ...p,
});
const json = (body: unknown, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers });
/** Antworten der Reihe nach */
const api = (...answers: Response[]) => vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => answers.shift()!);

describe("Vivid-Abruf", () => {
  it("liest alle Seiten, nimmt nur gebuchte Euro-Umsätze, Tag in deutscher Zeit", async () => {
    const f = api(
      json({ accounts: [account("k1"), account("k2", "USD")] }),
      json({ transactions: [tx("a"), tx("b", { state: "pending" }), tx("c", { state: "declined" })], next_cursor: "weiter" }),
      json({ transactions: [tx("a"), tx("d", { type: "card_payment", amount: "-15.40", original_amount: "-17.85", original_currency: "USD", counterparty: null, merchant: { name: "SHOP" }, reference: null })], next_cursor: null }),
    );
    const r = await fetchVividTransactions(KEY, f);
    expect(r.accounts).toBe(1);
    expect(r.transactions).toHaveLength(2);
    expect(r.transactions[0]).toMatchObject({ date: "2026-11-03", amount: 200, counterpartyName: "Kunde GmbH", counterpartyIban: "DE89370400440532013000", purpose: "Rechnung 20261101-2", accountIban: "DE02120300000000202051" });
    expect(r.transactions[1]).toMatchObject({ amount: -15.4, counterpartyName: "SHOP", counterpartyIban: null, purpose: "Kartenzahlung · 17,85 USD" });
    expect(JSON.parse(f.mock.calls[2][1].body as string)).toMatchObject({ account_ids: ["k1"], cursor: "weiter" });
    expect((f.mock.calls[0][1].headers as Record<string, string>).Authorization).toBe(KEY);
  });

  it("wartet bei 429 und versucht es erneut", async () => {
    const f = api(json({}, 429, { "retry-after": "0" }), json({ accounts: [account("k1")] }), json({ transactions: [], next_cursor: null }));
    expect((await fetchVividTransactions(KEY, f)).transactions).toEqual([]);
  });

  it("Fehler: verständlicher Text ohne Schlüssel, nichts Halbes übernommen", async () => {
    const fails = async (...a: Response[]) => fetchVividTransactions(KEY, api(...a)).then(() => "ok", (e: Error & { permanent: boolean }) => `${e.permanent} ${e.message}`);
    expect(await fails(json({ errors: [{ code: "key_expired", message: KEY }] }, 401))).toMatch(/^true .*abgelaufen/);
    expect(await fails(json({ errors: [{ code: "scope_denied" }] }, 403))).toMatch(/transactions:read/);
    expect(await fails(new Response("kaputt", { status: 500 }))).toMatch(/^false .*500/);
    expect(await fails(json({ accounts: [account("k1")] }), json({ transactions: [{ id: "x" }] }))).toMatch(/nicht versteht/);
    expect(await fails(json({ accounts: [] }))).toMatch(/kein Euro-Konto/);
    await expect(fetchVividTransactions(KEY, async () => { throw new Error(KEY); })).rejects.toThrow(/nicht erreichbar/);
  });
});

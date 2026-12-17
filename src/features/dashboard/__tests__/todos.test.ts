import { describe, expect, it } from "vitest";
import { buildTodos, type TodoInput } from "../todos";

const NOW = new Date("2026-11-14T12:00:00+01:00");
const empty: TodoInput = {
  overdue: { count: 0, total: 0, first: null },
  drafts: { count: 0, total: 0, first: null },
  inboxCount: 0,
  vat: null,
  now: NOW,
};

describe("buildTodos", () => {
  it("liefert nichts, wenn nichts ansteht", () => {
    expect(buildTodos(empty)).toEqual([]);
  });

  it("sortiert nach Dringlichkeit: überfällig, Belege, Entwürfe, USt", () => {
    const todos = buildTodos({
      overdue: { count: 2, total: 6489.68, first: { id: "a", label: "R-1 · Lumen" } },
      drafts: { count: 1, total: 2042.94, first: { id: "b", label: "Lumen" } },
      inboxCount: 3,
      vat: { payable: 1370.51, period: "November 2026", dueDate: "2026-12-10" },
      now: NOW,
    });
    expect(todos.map((t) => t.id)).toEqual(["overdue", "inbox", "drafts", "vat"]);
  });

  it("meldet fällige Abo-Rechnungen nach den Belegen", () => {
    const todos = buildTodos({ ...empty, inboxCount: 1, recurringDue: 2 });
    expect(todos.map((t) => t.id)).toEqual(["inbox", "recurring"]);
    expect(todos[1].title).toBe("2 Abo-Rechnungen sind fällig");
    expect(todos[1].href).toBe("/rechnungen/abos");
  });

  it("verlinkt die Voranmeldung auf den Zeitraum, den das To-do nennt", () => {
    const [t] = buildTodos({ ...empty, vat: { payable: 100, period: "November 2026", dueDate: "2026-12-10", href: "/berichte?jahr=2026&zeitraum=M11" } });
    expect(t.href).toBe("/berichte?jahr=2026&zeitraum=M11");
  });

  it("Abweichung von einer abgegebenen Voranmeldung steht ganz oben", () => {
    const todos = buildTodos({ ...empty, inboxCount: 1, corrections: [{ message: "Oktober 2026: 19,00 € Vorsteuer mehr als gemeldet. Korrigierte Voranmeldung nötig.", href: "/berichte?jahr=2026&zeitraum=M10" }] });
    expect(todos.map((t) => t.id)).toEqual(["correction", "inbox"]);
    expect(todos[0]).toMatchObject({ tone: "overdue", title: "Korrigierte Voranmeldung nötig", href: "/berichte?jahr=2026&zeitraum=M10" });
  });

  it("Abbuchungen ohne Beleg mit Summe und Link zum Bankabgleich", () => {
    const [t] = buildTodos({ ...empty, bankWithoutReceipt: { count: 3, total: 284.1 } });
    expect(t).toMatchObject({ id: "bank", title: "3 Abbuchungen ohne Beleg", amount: 284.1, href: "/bankabgleich" });
    expect(buildTodos({ ...empty, bankWithoutReceipt: { count: 0, total: 0 } })).toEqual([]);
  });

  it("verlinkt bei genau einer Rechnung direkt, sonst auf die Liste", () => {
    const one = buildTodos({ ...empty, overdue: { count: 1, total: 10, first: { id: "x1", label: "R · K" } } });
    expect(one[0].href).toBe("/rechnungen/x1");
    expect(one[0].title).toBe("Eine Rechnung ist überfällig");
    const many = buildTodos({ ...empty, overdue: { count: 3, total: 30, first: { id: "x1", label: "R · K" } } });
    expect(many[0].href).toBe("/rechnungen");
    expect(many[0].detail).toBe("R · K und weitere");
  });

  it("zeigt die USt neutral, bis die Frist näher als eine Woche ist", () => {
    const far = buildTodos({ ...empty, vat: { payable: 100, period: "November 2026", dueDate: "2026-12-10" } });
    expect(far[0].tone).toBe("neutral");
    const near = buildTodos({ ...empty, vat: { payable: 100, period: "November 2026", dueDate: "2026-11-18" } });
    expect(near[0].tone).toBe("open");
  });

  it("nennt eine Erstattung beim Namen und zeigt den Betrag positiv", () => {
    const [t] = buildTodos({ ...empty, vat: { payable: -250.5, period: "November 2026", dueDate: "2026-12-10" } });
    expect(t.detail).toContain("Vorsteuer-Erstattung");
    expect(t.amount).toBe(250.5);
  });
});

describe("Wochenlimit", () => {
  const limit = (level: "ok" | "near" | "over", used: number) => ({ used, limit: 8, week: 46, level });

  it("schweigt, solange das Limit nicht näher rückt oder nicht gesetzt ist", () => {
    expect(buildTodos({ ...empty, weeklyLimit: limit("ok", 3) })).toEqual([]);
    expect(buildTodos({ ...empty, weeklyLimit: null })).toEqual([]);
  });

  it("warnt ab 75 % amber, darüber rot", () => {
    const near = buildTodos({ ...empty, weeklyLimit: limit("near", 7) })[0];
    expect(near).toMatchObject({
      id: "hours",
      tone: "open",
      title: "Wochenlimit fast erreicht",
      detail: "7 von 8 h abgerechnet in KW 46",
      href: "/zeiterfassung",
    });
    const over = buildTodos({ ...empty, weeklyLimit: limit("over", 9.5) })[0];
    expect(over).toMatchObject({ tone: "overdue", title: "Wochenlimit überschritten", detail: "9,5 von 8 h abgerechnet in KW 46" });
  });

  it("steht nach den Belegen und vor den Entwürfen", () => {
    const todos = buildTodos({
      ...empty,
      inboxCount: 1,
      drafts: { count: 1, total: 10, first: { id: "d", label: "K" } },
      weeklyLimit: limit("over", 9),
    });
    expect(todos.map((t) => t.id)).toEqual(["inbox", "hours", "drafts"]);
  });

  describe("Sicherungs-Alarm", () => {
    it("zeigt nichts, solange die Sicherung in Ordnung ist", () => {
      expect(buildTodos({ ...empty, backup: null }).map((t) => t.id)).not.toContain("backup");
      expect(buildTodos(empty).map((t) => t.id)).not.toContain("backup");
    });

    it("meldet, dass es noch nie eine Sicherung außerhalb des Servers gab", () => {
      const t = buildTodos({ ...empty, backup: { level: "never", ageDays: null } }).find((x) => x.id === "backup");
      expect(t).toMatchObject({ tone: "overdue", title: "Noch keine Sicherung außerhalb des Servers", href: "/einstellungen/system" });
    });

    it("nennt das Alter, wenn die Sicherung ausbleibt", () => {
      const t = buildTodos({ ...empty, backup: { level: "stale", ageDays: 5 } }).find((x) => x.id === "backup");
      expect(t).toMatchObject({ tone: "overdue", title: "Letzte Sicherung vor 5 Tagen" });
    });

    it("steht vor den Entwürfen und der USt-Voranmeldung, aber hinter überfälligen Rechnungen", () => {
      const todos = buildTodos({
        overdue: { count: 1, total: 100, first: { id: "a", label: "R-1 · Lumen" } },
        drafts: { count: 1, total: 50, first: { id: "b", label: "Lumen" } },
        inboxCount: 0,
        vat: { payable: 10, period: "November 2026", dueDate: "2026-12-10" },
        backup: { level: "stale", ageDays: 4 },
        now: NOW,
      });
      expect(todos.map((t) => t.id)).toEqual(["overdue", "backup", "drafts", "vat"]);
    });
  });

  it("Angebote nachfassen: ein Angebot führt direkt in den Dialog, mehrere in die Liste", () => {
    const one = buildTodos({ ...empty, followUps: { count: 1, total: 1190, first: { id: "q1", label: "MD-A-0001 · Lumen", text: "läuft in 3 Tagen ab", expired: false } } });
    expect(one).toEqual([
      { id: "followup", tone: "neutral", title: "Angebot nachfassen", detail: "MD-A-0001 · Lumen · läuft in 3 Tagen ab", amount: 1190, actionLabel: "Nachfassen", href: "/angebote/q1?nachfassen=1" },
    ]);
    const many = buildTodos({ ...empty, followUps: { count: 2, total: 2000, first: { id: "q1", label: "MD-A-0001 · Lumen", text: "seit 2 Tagen abgelaufen", expired: true } } });
    expect(many[0]).toMatchObject({ title: "2 Angebote nachfassen", tone: "open", href: "/angebote", detail: "MD-A-0001 · Lumen · seit 2 Tagen abgelaufen und weitere" });
    expect(buildTodos({ ...empty, followUps: { count: 0, total: 0, first: null } })).toEqual([]);
  });

  it("Fällige Abschläge: führt zum Zahlungsplan des Angebots", () => {
    const todos = buildTodos({ ...empty, downPayments: { count: 2, total: 5000, first: { id: "q1", label: "MD-A-0001 · Lumen", text: "1. Abschlag bei Auftrag seit 01.12.2026" } } });
    expect(todos).toEqual([
      { id: "downpayment", tone: "open", title: "2 Abschläge stellen", detail: "MD-A-0001 · Lumen · 1. Abschlag bei Auftrag seit 01.12.2026 und weitere", amount: 5000, actionLabel: "Abschlag stellen", href: "/angebote/q1#zahlungsplan" },
    ]);
  });
});

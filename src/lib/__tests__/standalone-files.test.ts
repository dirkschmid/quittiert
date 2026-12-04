import { describe, expect, it } from "vitest";
import { fileNameFromDisposition, isStandalone, standaloneFileUrl } from "../client/standalone-files";

const O = "https://buchhaltung.example";

describe("Dateien im Vollbild-Modus (Homescreen)", () => {
  it("PDFs von Angeboten, Rechnungen und Mahnungen werden angezeigt statt heruntergeladen", () => {
    expect(standaloneFileUrl("/api/dokumente/abc/pdf", O)).toBe(`${O}/api/dokumente/abc/pdf?inline`);
    expect(standaloneFileUrl("/api/dokumente/abc/pdf?inline", O)).toBe(`${O}/api/dokumente/abc/pdf?inline`);
    expect(standaloneFileUrl("/api/dokumente/abc/mahnungen/n1", O)).toBe(`${O}/api/dokumente/abc/mahnungen/n1?inline`);
  });

  it("andere Dateien öffnen unverändert im neuen Fenster", () => {
    expect(standaloneFileUrl("/api/dokumente/abc/versandpaket", O)).toBe(`${O}/api/dokumente/abc/versandpaket`);
    expect(standaloneFileUrl("/api/berichte/steuerpaket?jahr=2026&zeitraum=J", O)).toBe(`${O}/api/berichte/steuerpaket?jahr=2026&zeitraum=J`);
    expect(standaloneFileUrl(`${O}/api/system/backup`, O)).toBe(`${O}/api/system/backup`);
  });

  it("Seiten der App und fremde Adressen bleiben normale Links", () => {
    expect(standaloneFileUrl("/angebote/abc", O)).toBeNull();
    expect(standaloneFileUrl("https://www.elster.de/eportal/start", O)).toBeNull();
    expect(standaloneFileUrl("https://andere.example/api/dokumente/x/pdf", O)).toBeNull();
  });

  it("erkennt den Vollbild-Modus über display-mode oder navigator.standalone (iOS)", () => {
    const win = (standalone: boolean, ios?: boolean) => ({ matchMedia: () => ({ matches: standalone }) as MediaQueryList, navigator: { standalone: ios } as unknown as Navigator });
    expect(isStandalone(win(true))).toBe(true);
    expect(isStandalone(win(false, true))).toBe(true);
    expect(isStandalone(win(false))).toBe(false);
  });

  it("Dateiname aus dem Server-Kopf, UTF-8 zuerst", () => {
    expect(fileNameFromDisposition(`attachment; filename*=UTF-8''Angebot%20M%C3%BCller.pdf`, "x")).toBe("Angebot Müller.pdf");
    expect(fileNameFromDisposition('inline; filename="MD-A-0007.pdf"', "x")).toBe("MD-A-0007.pdf");
    expect(fileNameFromDisposition(null, "pdf")).toBe("pdf");
  });
});

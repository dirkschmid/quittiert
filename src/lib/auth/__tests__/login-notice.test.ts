import { describe, expect, it } from "vitest";
import { encodeLoginNotice, parseLoginNotice } from "../login-notice";

describe("Hinweis nach der Anmeldung", () => {
  it("hin und zurück", () => {
    const v = { failures: 7, addresses: 3, since: "2026-12-10T13:05:00.000Z" };
    expect(parseLoginNotice(encodeLoginNotice(v))).toEqual(v);
  });

  it("Unsinn oder null Fehlversuche ergeben keinen Hinweis", () => {
    expect(parseLoginNotice(undefined)).toBeNull();
    expect(parseLoginNotice("0.0.2026-12-10T13:05:00.000Z")).toBeNull();
    expect(parseLoginNotice("<script>")).toBeNull();
  });
});

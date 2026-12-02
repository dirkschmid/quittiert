import { describe, expect, it } from "vitest";
import { hosting } from "../hosting";

const env = (v: Record<string, string>) => v as unknown as NodeJS.ProcessEnv;

describe("Betriebsart", () => {
  it("erkennt Sliplane an SLIPLANE_SERVICE_ID", () => {
    expect(hosting(env({ SLIPLANE_SERVICE_ID: "service_abc123" }))).toBe("sliplane");
    expect(hosting(env({}))).toBeNull();
    expect(hosting(env({ SLIPLANE_SERVICE_ID: "" }))).toBeNull();
  });
});

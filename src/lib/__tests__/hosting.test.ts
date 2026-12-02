import { describe, expect, it } from "vitest";
import { hosting } from "../hosting";

const env = (v: Record<string, string>) => v as unknown as NodeJS.ProcessEnv;

describe("Betriebsart", () => {
  it("erkennt Render an RENDER=true", () => {
    expect(hosting(env({ RENDER: "true" }))).toBe("render");
    expect(hosting(env({}))).toBeNull();
    expect(hosting(env({ RENDER: "1" }))).toBeNull();
  });
});

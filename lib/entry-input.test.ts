import { describe, expect, it } from "vitest";
import { parseEntryInput } from "./entry-input";

describe("parseEntryInput", () => {
  it("keeps only the provided fields", () => {
    const result = parseEntryInput({ date: "2026-11-22", weight_kg: 54.42, kcal: 2410.6 });
    expect(result).toEqual({ ok: true, patch: { date: "2026-11-22", weight_kg: 54.42, kcal: 2411 } });
  });

  it("treats empty, null and zero as not provided", () => {
    const result = parseEntryInput({ date: "2026-11-22", weight_kg: "", kcal: 0, steps: null, fat_g: " " });
    expect(result).toEqual({ ok: true, patch: { date: "2026-11-22" } });
  });

  it("accepts numeric strings with a French decimal comma", () => {
    const result = parseEntryInput({ date: "2026-11-22", weight_kg: "54,3", steps: "8 432" });
    expect(result).toEqual({ ok: true, patch: { date: "2026-11-22", weight_kg: 54.3, steps: 8432 } });
  });

  it("rejects invalid dates", () => {
    expect(parseEntryInput({ date: "2026-02-30" }).ok).toBe(false);
    expect(parseEntryInput({ date: "22/11/2026" }).ok).toBe(false);
    expect(parseEntryInput({}).ok).toBe(false);
  });

  it("rejects non-numeric and implausible values", () => {
    expect(parseEntryInput({ date: "2026-11-22", kcal: "abc" }).ok).toBe(false);
    expect(parseEntryInput({ date: "2026-11-22", weight_kg: 54300 }).ok).toBe(false);
    expect(parseEntryInput({ date: "2026-11-22", kcal: -5 }).ok).toBe(false);
  });
});

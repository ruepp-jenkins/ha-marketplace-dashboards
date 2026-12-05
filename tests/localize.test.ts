import { describe, expect, it } from "vitest";

import { localize } from "../src/localize";

describe("localize", () => {
  it("uses the base language of a regional code", () => {
    expect(localize("de-CH", "entity_card.entity")).toBe("Entität");
  });

  it("falls back to English", () => {
    expect(localize("fr", "entity_card.entity")).toBe("Entity");
  });

  it("fills placeholders", () => {
    expect(localize("en", "entity_card.not_found", { entity: "a.b" })).toContain("a.b");
  });
});

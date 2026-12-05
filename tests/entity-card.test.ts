import { describe, expect, it } from "vitest";

import { RueppEntityCard } from "../src/cards/ruepp-entity-card";
import type { HomeAssistant } from "../src/shared/types";

const hass: HomeAssistant = {
  language: "de",
  states: {
    "sensor.demo": {
      entity_id: "sensor.demo",
      state: "1",
      attributes: { friendly_name: "<b>Demo</b>" },
    },
  },
  entities: {},
  formatEntityState: (stateObj) => stateObj.state,
  formatEntityName: (stateObj) => stateObj.entity_id,
  callService: async () => undefined,
  hassUrl: (path) => path,
};

async function render(entity: string): Promise<RueppEntityCard> {
  const card = document.createElement("ruepp-entity-card") as RueppEntityCard;
  card.setConfig({ type: "custom:ruepp-entity-card", entity });
  card.hass = hass;
  document.body.append(card);
  await card.updateComplete;
  return card;
}

describe("ruepp-entity-card", () => {
  it("rejects a config without an entity id", () => {
    const card = new RueppEntityCard();
    expect(() => card.setConfig({ type: "x", entity: "" })).toThrow();
  });

  it("shows names as text, never as markup", async () => {
    const card = await render("sensor.demo");
    expect(card.shadowRoot?.querySelector(".name")?.textContent).toBe("<b>Demo</b>");
    expect(card.shadowRoot?.querySelector("b")).toBeNull();
  });

  it("warns in the user's language about a missing entity", async () => {
    const card = await render("sensor.missing");
    expect(card.shadowRoot?.textContent).toContain("Entität nicht gefunden");
  });

  it("asks Home Assistant for the details dialog", async () => {
    const card = await render("sensor.demo");
    let detail: unknown;
    card.addEventListener("hass-more-info", (event) => {
      detail = (event as CustomEvent).detail;
    });
    card.shadowRoot?.querySelector("button")?.click();
    expect(detail).toEqual({ entityId: "sensor.demo" });
  });

  it("is listed in the card picker", () => {
    expect(window.customCards?.map((card) => card.type)).toContain("ruepp-entity-card");
  });
});

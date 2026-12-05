import { LitElement, css, html, nothing } from "lit";
import { property, state } from "lit/decorators.js";

import { localize } from "../localize";
import { registerCard } from "../shared/register";
import type { HomeAssistant } from "../shared/types";

export interface EntityCardConfig {
  type: string;
  entity: string;
  name?: string;
}

export class RueppEntityCard extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;

  @state() private config?: EntityCardConfig;

  static override styles = css`
    button {
      display: flex;
      flex-direction: column;
      justify-content: center;
      gap: 4px;
      box-sizing: border-box;
      width: 100%;
      height: 100%;
      padding: 16px;
      border: 0;
      border-radius: inherit;
      background: none;
      color: var(--primary-text-color);
      font: inherit;
      text-align: start;
      cursor: pointer;
    }
    button:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: -2px;
    }
    .name {
      color: var(--secondary-text-color);
    }
    .state {
      font-size: 1.5rem;
    }
    .warning {
      padding: 16px;
      color: var(--warning-color);
    }
  `;

  static getStubConfig(hass: HomeAssistant, entities: string[]) {
    return { entity: entities[0] ?? Object.keys(hass.states)[0] ?? "sun.sun" };
  }

  static getConfigForm() {
    // The form has no hass object, so it follows the language of the document.
    const language = document.documentElement.lang || navigator.language;
    return {
      schema: [
        { name: "entity", required: true, selector: { entity: {} } },
        { name: "name", selector: { text: {} } },
      ],
      computeLabel: (field: { name: string }) =>
        localize(
          language,
          field.name === "entity" ? "entity_card.entity" : "entity_card.display_name",
        ),
    };
  }

  setConfig(config: EntityCardConfig): void {
    if (typeof config?.entity !== "string" || !config.entity.includes(".")) {
      throw new Error("ruepp-entity-card: 'entity' must be an entity id");
    }
    this.config = config;
  }

  getCardSize(): number {
    return 2;
  }

  getGridOptions() {
    return { columns: 6, rows: 2, min_rows: 2 };
  }

  override render() {
    if (!this.config || !this.hass) return nothing;
    const { entity, name } = this.config;
    const stateObj = this.hass.states[entity];
    if (!stateObj) {
      return html`<ha-card>
        <div class="warning" role="alert">
          ${localize(this.hass.language, "entity_card.not_found", { entity })}
        </div>
      </ha-card>`;
    }
    return html`<ha-card>
      <button type="button" @click=${this.showDetails}>
        <span class="name">${name ?? stateObj.attributes.friendly_name ?? entity}</span>
        <span class="state">${this.hass.formatEntityState(stateObj)}</span>
      </button>
    </ha-card>`;
  }

  private showDetails(): void {
    this.dispatchEvent(
      new CustomEvent("hass-more-info", {
        bubbles: true,
        composed: true,
        detail: { entityId: this.config?.entity },
      }),
    );
  }
}

const language = document.documentElement.lang || navigator.language;

registerCard(RueppEntityCard, {
  type: "ruepp-entity-card",
  name: localize(language, "entity_card.name"),
  description: localize(language, "entity_card.description"),
});

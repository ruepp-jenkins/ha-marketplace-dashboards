import {
  LitElement,
  css,
  html,
  nothing,
  type CSSResultGroup,
  type TemplateResult,
} from "lit";
import { property, state } from "lit/decorators.js";

import { localize, type TranslationKey } from "../localize";
import type { HassEntity, HomeAssistant } from "../shared/types";
import { blikvmDevice, firstBlikvmDeviceId, type BlikvmDevice } from "./device";
import "./screen";

export interface BlikvmCardConfig {
  type: string;
  device_id?: string;
  title?: string;
}

const UNAVAILABLE = ["unavailable", "unknown"];

/** What all BliKVM cards share: the configured device and its entities. */
export abstract class BlikvmCard extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;

  @state() protected config?: BlikvmCardConfig;

  static override styles: CSSResultGroup = css`
    ha-card {
      overflow: hidden;
    }
    h2 {
      margin: 0;
      padding: 12px 16px 0;
      font-size: 1.2rem;
      font-weight: 500;
    }
    .message {
      padding: 16px;
      color: var(--warning-color);
    }
    .content {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 12px 16px 16px;
    }
    label {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    select,
    textarea,
    button {
      font: inherit;
      color: var(--primary-text-color);
      background: var(--card-background-color);
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      padding: 8px 12px;
    }
    select {
      min-width: 0;
      flex: 0 1 60%;
    }
    button {
      cursor: pointer;
    }
    button:disabled {
      opacity: 0.5;
      cursor: default;
    }
  `;

  static getStubConfig(hass: HomeAssistant) {
    return { device_id: firstBlikvmDeviceId(hass) };
  }

  static getConfigForm() {
    // The form has no hass object, so it follows the language of the document.
    const language = document.documentElement.lang || navigator.language;
    return {
      schema: [
        {
          name: "device_id",
          required: true,
          selector: { device: { filter: { integration: "ruepp_blikvm" } } },
        },
        { name: "title", selector: { text: {} } },
      ],
      computeLabel: (field: { name: string }) =>
        localize(language, field.name === "device_id" ? "blikvm.device" : "blikvm.title"),
    };
  }

  setConfig(config: BlikvmCardConfig): void {
    if (config?.device_id !== undefined && typeof config.device_id !== "string") {
      throw new Error("'device_id' must be a text");
    }
    this.config = config;
  }

  protected abstract renderDevice(device: BlikvmDevice): TemplateResult;

  override render() {
    if (!this.hass || !this.config) return nothing;
    const device = blikvmDevice(this.hass, this.config.device_id ?? "");
    if (!device.get("screen")) {
      return html`<ha-card>
        <div class="message" role="alert">${this.text("blikvm.no_device")}</div>
      </ha-card>`;
    }
    return html`<ha-card>
      ${this.config.title ? html`<h2>${this.config.title}</h2>` : nothing}
      ${this.renderDevice(device)}
    </ha-card>`;
  }

  protected text(key: TranslationKey, values?: Record<string, string>): string {
    return localize(this.hass?.language, key, values);
  }

  protected renderScreen(device: BlikvmDevice) {
    return html`<ruepp-blikvm-screen
      .hass=${this.hass}
      .camera=${device.get("screen")}
      .signal=${device.get("video_signal")}
      .deviceId=${this.config?.device_id ?? ""}
      .allowControl=${device.get("ctrl_alt_del") !== undefined}
    ></ruepp-blikvm-screen>`;
  }

  /** A dropdown bound to a select entity. */
  protected renderSelect(
    entity: HassEntity | undefined,
    label: string,
    optionLabel: (option: string) => string = (option) => option,
  ) {
    if (!entity) return nothing;
    const options = entity.attributes.options ?? [];
    return html`<label>
      <span>${label}</span>
      <select
        ?disabled=${entity.state === "unavailable"}
        @change=${(event: Event) =>
          this.selectOption(entity, (event.target as HTMLSelectElement).value)}
      >
        ${
          UNAVAILABLE.includes(entity.state)
            ? html`<option value="" selected disabled>–</option>`
            : nothing
        }
        ${options.map(
          (option) =>
            html`<option value=${option} .selected=${option === entity.state}>
              ${optionLabel(option)}
            </option>`,
        )}
      </select>
    </label>`;
  }

  private selectOption(entity: HassEntity, option: string): void {
    void this.hass?.callService("select", "select_option", {
      entity_id: entity.entity_id,
      option,
    });
  }
}

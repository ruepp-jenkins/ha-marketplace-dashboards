import { css, html, nothing } from "lit";
import { state } from "lit/decorators.js";

import { BlikvmCard } from "../blikvm/base-card";
import { DOMAIN, type BlikvmDevice } from "../blikvm/device";
import { localize } from "../localize";
import { registerCard } from "../shared/register";
import type { HassEntity } from "../shared/types";

const CONFIRM_MS = 5000;
// These can interrupt the computer, so they need a second click.
const ATX_BUTTONS = ["power", "reset", "force_off"];

export class RueppBlikvmControlCard extends BlikvmCard {
  @state() private armed = "";
  @state() private draft = "";
  @state() private layout = "";

  private disarm?: ReturnType<typeof setTimeout>;

  static override styles = [
    BlikvmCard.styles,
    css`
      .buttons {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      button.armed {
        background: var(--error-color);
        border-color: var(--error-color);
        color: var(--text-primary-color);
      }
      .hint {
        color: var(--error-color);
      }
      textarea {
        resize: vertical;
        min-height: 2.5em;
      }
    `,
  ];

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.disarm);
    this.armed = "";
  }

  getCardSize(): number {
    return 12;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  protected override renderDevice(device: BlikvmDevice) {
    const atx = ATX_BUTTONS.map((key) => device.get(key)).filter(
      (entity): entity is HassEntity => entity !== undefined,
    );
    const shortcut = device.get("ctrl_alt_del");
    const channel = device.get("channel");
    return html`${this.renderScreen(device)}
      <div class="content">
        ${this.renderSelect(channel, this.text("blikvm.channel"))}
        ${this.renderSelect(
          device.get("virtual_media"),
          this.text("blikvm.media"),
          (option) => (option === "none" ? this.text("blikvm.nothing_mounted") : option),
        )}
        ${
          atx.length
            ? html`<div class="buttons atx">
                ${atx.map((entity) => this.renderButton(entity, true))}
              </div>`
            : nothing
        }
        ${
          this.armed
            ? html`<div class="hint" role="alert">
                ${this.text("blikvm.confirm")}
                ${channel ? `(${this.text("blikvm.channel")}: ${channel.state})` : ""}
              </div>`
            : nothing
        }
        ${
          shortcut || device.wake.length
            ? html`<div class="buttons">
                ${shortcut ? this.renderButton(shortcut, false) : nothing}
                ${device.wake.map((entity) => this.renderButton(entity, false))}
              </div>`
            : nothing
        }
        ${shortcut ? this.renderText() : nothing}
      </div>`;
  }

  private renderButton(entity: HassEntity, confirm: boolean) {
    const armed = this.armed === entity.entity_id;
    return html`<button
      type="button"
      class=${armed ? "armed" : ""}
      ?disabled=${entity.state === "unavailable"}
      @click=${() => this.press(entity.entity_id, confirm)}
    >
      ${this.hass?.formatEntityName(entity, { type: "entity" })}
    </button>`;
  }

  private press(entityId: string, confirm: boolean): void {
    clearTimeout(this.disarm);
    if (confirm && this.armed !== entityId) {
      this.armed = entityId;
      this.disarm = setTimeout(() => (this.armed = ""), CONFIRM_MS);
      return;
    }
    this.armed = "";
    void this.hass?.callService("button", "press", { entity_id: entityId });
  }

  private renderText() {
    const layout = this.layout || (this.hass?.language === "de" ? "de-DE" : "en-US");
    return html`<textarea
        rows="2"
        autocomplete="off"
        spellcheck="false"
        aria-label=${this.text("blikvm.type_text")}
        placeholder=${this.text("blikvm.type_text")}
        .value=${this.draft}
        @input=${(event: Event) =>
          (this.draft = (event.target as HTMLTextAreaElement).value)}
      ></textarea>
      <label>
        <span>${this.text("blikvm.layout")}</span>
        <select
          @change=${(event: Event) =>
            (this.layout = (event.target as HTMLSelectElement).value)}
        >
          ${["en-US", "de-DE"].map(
            (option) =>
              html`<option value=${option} .selected=${option === layout}>
                ${option}
              </option>`,
          )}
        </select>
        <button
          type="button"
          class="send"
          ?disabled=${!this.draft}
          @click=${() => this.sendText(layout)}
        >
          ${this.text("blikvm.send")}
        </button>
      </label>`;
  }

  private async sendText(layout: string): Promise<void> {
    try {
      await this.hass?.callService(DOMAIN, "send_text", {
        device_id: this.config?.device_id,
        text: this.draft,
        layout,
      });
      // The text can be a password: do not keep it on the screen.
      this.draft = "";
    } catch {
      // Home Assistant shows the reason; keep the text for a correction.
    }
  }
}

const language = document.documentElement.lang || navigator.language;

registerCard(RueppBlikvmControlCard, {
  type: "ruepp-blikvm-control-card",
  name: localize(language, "blikvm.control_card_name"),
  description: localize(language, "blikvm.control_card_description"),
});

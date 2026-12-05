import { css, html } from "lit";

import { BlikvmCard } from "../blikvm/base-card";
import type { BlikvmDevice } from "../blikvm/device";
import { localize } from "../localize";
import { showMoreInfo } from "../shared/events";
import { registerCard } from "../shared/register";
import type { HassEntity } from "../shared/types";

const ROWS = [
  "video_signal",
  "resolution",
  "frame_rate",
  "power_led",
  "disk_led",
  "usb_connected",
  "channel",
  "virtual_media",
  "media_free",
  "cpu_temperature",
  "cpu_usage",
  "memory_usage",
  "clients",
  "last_boot",
  "token_expires",
];

export class RueppBlikvmInfoCard extends BlikvmCard {
  static override styles = [
    BlikvmCard.styles,
    css`
      .content {
        gap: 0;
      }
      button.row {
        display: flex;
        justify-content: space-between;
        gap: 16px;
        border: 0;
        border-radius: 4px;
        background: none;
        padding: 8px 0;
        text-align: start;
      }
      .label {
        color: var(--secondary-text-color);
      }
      .value {
        text-align: end;
        overflow-wrap: anywhere;
      }
    `,
  ];

  getCardSize(): number {
    return 8;
  }

  getGridOptions() {
    return { columns: 6, min_columns: 6 };
  }

  protected override renderDevice(device: BlikvmDevice) {
    const entities = ROWS.map((key) => device.get(key)).filter(
      (entity): entity is HassEntity => entity !== undefined,
    );
    return html`<div class="content">
      ${entities.map(
        (entity) =>
          html`<button
            type="button"
            class="row"
            @click=${() => showMoreInfo(this, entity.entity_id)}
          >
            <span class="label"
              >${this.hass?.formatEntityName(entity, { type: "entity" })}</span
            >
            <span class="value">${this.hass?.formatEntityState(entity)}</span>
          </button>`,
      )}
    </div>`;
  }
}

const language = document.documentElement.lang || navigator.language;

registerCard(RueppBlikvmInfoCard, {
  type: "ruepp-blikvm-info-card",
  name: localize(language, "blikvm.info_card_name"),
  description: localize(language, "blikvm.info_card_description"),
});

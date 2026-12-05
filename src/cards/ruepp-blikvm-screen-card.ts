import { css, html, nothing } from "lit";

import { BlikvmCard } from "../blikvm/base-card";
import type { BlikvmDevice } from "../blikvm/device";
import { localize } from "../localize";
import { registerCard } from "../shared/register";

export class RueppBlikvmScreenCard extends BlikvmCard {
  static override styles = [
    BlikvmCard.styles,
    css`
      .content {
        padding-top: 12px;
      }
    `,
  ];

  getCardSize(): number {
    return 6;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  protected override renderDevice(device: BlikvmDevice) {
    const channel = device.get("channel");
    return html`${this.renderScreen(device)}
    ${
      channel
        ? html`<div class="content">
            ${this.renderSelect(channel, this.text("blikvm.channel"))}
          </div>`
        : nothing
    }`;
  }
}

const language = document.documentElement.lang || navigator.language;

registerCard(RueppBlikvmScreenCard, {
  type: "ruepp-blikvm-screen-card",
  name: localize(language, "blikvm.screen_card_name"),
  description: localize(language, "blikvm.screen_card_description"),
});

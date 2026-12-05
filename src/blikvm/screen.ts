import { LitElement, css, html, nothing } from "lit";
import { property, state } from "lit/decorators.js";

import { localize } from "../localize";
import type { HassEntity, HomeAssistant } from "../shared/types";
import { DOMAIN } from "./device";
import { chord, isModifier, isSupportedKey } from "./keys";

const RETRY_MS = 3000;
const SCROLL_INTERVAL_MS = 100;
const SCROLL_STEP = 3;

/**
 * The live picture of the controlled computer. Input is only forwarded after the
 * user switched control on, so scrolling a dashboard never clicks on the computer.
 */
export class RueppBlikvmScreen extends LitElement {
  @property({ attribute: false }) hass?: HomeAssistant;
  @property({ attribute: false }) camera?: HassEntity;
  @property({ attribute: false }) signal?: HassEntity;
  @property() deviceId = "";
  @property({ type: Boolean }) allowControl = true;

  @state() private control = false;
  @state() private streamUrl = "";

  private queue: Promise<unknown> = Promise.resolve();
  private retry?: ReturnType<typeof setTimeout>;
  private lastScroll = 0;
  private loneModifier = "";

  static override styles = css`
    .frame {
      position: relative;
      background: #000;
      min-height: 120px;
      display: flex;
      align-items: center;
    }
    img {
      display: block;
      width: 100%;
      height: auto;
    }
    .frame.control {
      outline: 2px solid var(--primary-color);
      outline-offset: -2px;
      cursor: crosshair;
      touch-action: none;
    }
    .frame:focus-visible {
      outline: 2px solid var(--primary-color);
    }
    .overlay {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      color: #fff;
      background: rgb(0 0 0 / 60%);
      pointer-events: none;
    }
    .bar {
      display: flex;
      gap: 8px;
      justify-content: flex-end;
      padding: 8px 8px 0;
    }
    button {
      font: inherit;
      color: var(--primary-text-color);
      background: none;
      border: 1px solid var(--divider-color);
      border-radius: 8px;
      padding: 4px 12px;
      cursor: pointer;
    }
    button[aria-pressed="true"] {
      background: var(--primary-color);
      color: var(--text-primary-color);
    }
  `;

  private readonly onVisibility = () => this.requestUpdate();

  override connectedCallback(): void {
    super.connectedCallback();
    document.addEventListener("visibilitychange", this.onVisibility);
    this.requestUpdate();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    document.removeEventListener("visibilitychange", this.onVisibility);
    clearTimeout(this.retry);
    // Close the stream: a detached image would keep loading it.
    this.renderRoot.querySelector("img")?.removeAttribute("src");
    this.streamUrl = "";
    this.control = false;
  }

  override willUpdate(): void {
    const token = this.camera?.attributes.access_token;
    const visible = this.isConnected && document.visibilityState !== "hidden";
    if (!this.hass || !this.camera || !token || !visible) {
      this.streamUrl = "";
      return;
    }
    // The token rotates; a running stream must not restart because of that.
    const path = `/api/camera_proxy_stream/${this.camera.entity_id}?`;
    if (!this.streamUrl.includes(path)) {
      this.streamUrl = this.hass.hassUrl(`${path}token=${token}`);
    }
  }

  override render() {
    const language = this.hass?.language;
    const noSignal = this.signal?.state === "off";
    return html`
      ${
        this.allowControl
          ? html`<div class="bar">
              <button type="button" @click=${this.fullscreen}>
                ${localize(language, "blikvm.fullscreen")}
              </button>
              <button
                type="button"
                class="toggle"
                aria-pressed=${this.control ? "true" : "false"}
                @click=${this.toggleControl}
              >
                ${localize(language, "blikvm.control")}
              </button>
            </div>`
          : nothing
      }
      <div
        class="frame ${this.control ? "control" : ""}"
        tabindex=${this.control ? 0 : -1}
        @keydown=${this.onKeyDown}
        @keyup=${this.onKeyUp}
        @wheel=${this.onWheel}
        @click=${this.onClick}
        @contextmenu=${this.onContextMenu}
      >
        ${
          this.streamUrl
            ? html`<img
                src=${this.streamUrl}
                alt=${localize(language, "blikvm.screen")}
                draggable="false"
                @error=${this.onStreamError}
              />`
            : nothing
        }
        ${
          noSignal
            ? html`<div class="overlay">${localize(language, "blikvm.no_signal")}</div>`
            : nothing
        }
      </div>
    `;
  }

  private onStreamError(): void {
    clearTimeout(this.retry);
    this.retry = setTimeout(() => {
      // Clearing the URL makes the next update build one with the current token.
      this.streamUrl = "";
      this.requestUpdate();
    }, RETRY_MS);
  }

  private async toggleControl(): Promise<void> {
    this.control = !this.control;
    await this.updateComplete;
    if (this.control) this.renderRoot.querySelector<HTMLElement>(".frame")?.focus();
  }

  private fullscreen(): void {
    void this.renderRoot.querySelector(".frame")?.requestFullscreen?.();
  }

  /** Commands run one after the other so the computer receives them in order. */
  private send(service: string, data: Record<string, unknown>): void {
    const hass = this.hass;
    if (!hass) return;
    this.queue = this.queue
      .then(() =>
        hass.callService(DOMAIN, service, { device_id: this.deviceId, ...data }),
      )
      // Home Assistant already shows the error to the user.
      .catch(() => undefined);
  }

  private pointerClick(event: MouseEvent, button: "left" | "middle" | "right"): void {
    const image = this.renderRoot.querySelector("img");
    if (!this.control || !image) return;
    event.preventDefault();
    const box = image.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const within = (value: number) => Math.min(1, Math.max(0, value));
    this.send("mouse_click", {
      button,
      x: within((event.clientX - box.left) / box.width),
      y: within((event.clientY - box.top) / box.height),
    });
  }

  private onClick(event: MouseEvent): void {
    this.pointerClick(event, "left");
  }

  private onContextMenu(event: MouseEvent): void {
    this.pointerClick(event, "right");
  }

  private onWheel(event: WheelEvent): void {
    if (!this.control) return;
    event.preventDefault();
    const now = Date.now();
    if (!event.deltaY || now - this.lastScroll < SCROLL_INTERVAL_MS) return;
    this.lastScroll = now;
    this.send("mouse_scroll", { delta: -Math.sign(event.deltaY) * SCROLL_STEP });
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (!this.control || !isSupportedKey(event.code)) return;
    event.preventDefault();
    event.stopPropagation();
    if (isModifier(event.code)) {
      this.loneModifier = event.code;
      return;
    }
    this.loneModifier = "";
    this.send("send_keys", { keys: chord(event) });
  }

  /** A modifier pressed on its own, such as the Windows key. */
  private onKeyUp(event: KeyboardEvent): void {
    if (!this.control || event.code !== this.loneModifier) return;
    event.preventDefault();
    this.loneModifier = "";
    this.send("send_keys", { keys: [event.code] });
  }
}

if (!customElements.get("ruepp-blikvm-screen")) {
  customElements.define("ruepp-blikvm-screen", RueppBlikvmScreen);
}

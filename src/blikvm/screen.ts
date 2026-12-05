import { LitElement, css, html, nothing } from "lit";
import { property, state } from "lit/decorators.js";

import { localize } from "../localize";
import type { HassEntity, HomeAssistant } from "../shared/types";
import { DOMAIN } from "./device";
import { chord, isModifier, isSupportedKey } from "./keys";
import { pointOnPicture } from "./pointer";

const RETRY_MS = 3000;
const SCROLL_INTERVAL_MS = 100;
const SCROLL_STEP = 3;
const FULLSCREEN_WAIT_MS = 500;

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
  /** Fills the window, for clients without a real full screen. */
  @state() private expanded = false;
  @state() private nativeFullscreen = false;

  private queue: Promise<unknown> = Promise.resolve();
  private retry?: ReturnType<typeof setTimeout>;
  private lastScroll = 0;
  private loneModifier = "";
  private fullscreenCheck?: ReturnType<typeof setTimeout>;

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
    .frame:fullscreen img,
    .frame.expanded img {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
    .frame.expanded {
      position: fixed;
      inset: 0;
      z-index: 10;
      width: 100%;
      height: 100%;
      max-width: none;
      max-height: none;
      margin: 0;
      padding: 0;
      border: 0;
    }
    /* In the middle: the corners of a desktop hold window buttons and menus. */
    .tools {
      position: absolute;
      top: max(4px, env(safe-area-inset-top));
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      gap: 8px;
      opacity: 0.6;
      cursor: default;
    }
    .tools:hover,
    .tools:focus-within {
      opacity: 1;
    }
    .tools button {
      white-space: nowrap;
      color: #fff;
      background: rgb(0 0 0 / 70%);
      border-color: #fff;
    }
    .tools button[aria-pressed="true"] {
      background: var(--primary-color);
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
    clearTimeout(this.fullscreenCheck);
    this.expanded = false;
    this.nativeFullscreen = false;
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
      <div class="bar">
        <button type="button" class="fullscreen" @click=${this.fullscreen}>
          ${localize(language, "blikvm.fullscreen")}
        </button>
        ${this.allowControl ? this.renderToggle() : nothing}
      </div>
      <div
        class="frame ${this.control ? "control" : ""} ${this.expanded ? "expanded" : ""}"
        tabindex=${this.control ? 0 : -1}
        @keydown=${this.onKeyDown}
        @keyup=${this.onKeyUp}
        @wheel=${this.onWheel}
        @click=${this.onClick}
        @contextmenu=${this.onContextMenu}
        @fullscreenchange=${this.onFullscreenChange}
      >
        ${
          this.expanded || this.nativeFullscreen
            ? html`<div
                class="tools"
                @click=${this.keepFromComputer}
                @contextmenu=${this.keepFromComputer}
                @keydown=${this.keepFromComputer}
                @keyup=${this.keepFromComputer}
                @wheel=${this.keepFromComputer}
              >
                ${this.allowControl ? this.renderToggle() : nothing}
                <button type="button" class="close" @click=${this.leaveFullscreen}>
                  ${localize(language, "blikvm.close")}
                </button>
              </div>`
            : nothing
        }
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

  private renderToggle() {
    return html`<button
      type="button"
      class="toggle"
      aria-pressed=${this.control ? "true" : "false"}
      @click=${this.toggleControl}
    >
      ${localize(this.hass?.language, "blikvm.control")}
    </button>`;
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
    const frame = this.renderRoot.querySelector<HTMLElement>(".frame");
    if (!frame) return;
    if (!frame.requestFullscreen) {
      this.expanded = true;
      return;
    }
    void Promise.resolve(frame.requestFullscreen()).catch(() => undefined);
    // Some app views accept the request and then do nothing.
    clearTimeout(this.fullscreenCheck);
    this.fullscreenCheck = setTimeout(() => {
      if (!this.shadowRoot?.fullscreenElement) this.expanded = true;
    }, FULLSCREEN_WAIT_MS);
  }

  private onFullscreenChange(): void {
    this.nativeFullscreen = !!this.shadowRoot?.fullscreenElement;
  }

  private leaveFullscreen(): void {
    this.expanded = false;
    if (this.shadowRoot?.fullscreenElement) void document.exitFullscreen();
  }

  /** The tools lie on the picture: their events are not meant for the computer. */
  private keepFromComputer(event: Event): void {
    event.stopPropagation();
  }

  override updated(): void {
    const frame = this.renderRoot.querySelector<HTMLElement>(".frame");
    // The top layer keeps the picture above the dashboard, whatever surrounds it.
    if (!frame?.showPopover) return;
    if (this.expanded && !frame.hasAttribute("popover")) {
      frame.setAttribute("popover", "manual");
      frame.showPopover();
    } else if (!this.expanded && frame.hasAttribute("popover")) {
      frame.removeAttribute("popover");
    }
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
    const point = pointOnPicture(
      image.getBoundingClientRect(),
      { width: image.naturalWidth, height: image.naturalHeight },
      event.clientX,
      event.clientY,
    );
    if (point) this.send("mouse_click", { button, ...point });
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
    if (!this.control && this.expanded && event.code === "Escape") {
      this.expanded = false;
    }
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

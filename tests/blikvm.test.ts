import { afterEach, describe, expect, it, vi } from "vitest";

import "../src/index";
import { chord, isSupportedKey } from "../src/blikvm/keys";
import { pointOnPicture } from "../src/blikvm/pointer";
import type { BlikvmCard } from "../src/blikvm/base-card";
import type { HassEntity, HomeAssistant } from "../src/shared/types";

const entity = (id: string, state: string, attributes = {}): HassEntity => ({
  entity_id: id,
  state,
  attributes,
});

function fakeHass(language = "en") {
  const states: Record<string, HassEntity> = {
    screen: entity("camera.screen", "idle", { access_token: "abc" }),
    video_signal: entity("binary_sensor.signal", "on"),
    channel: entity("select.channel", "2 · server", { options: ["1", "2 · server"] }),
    virtual_media: entity("select.media", "none", { options: ["none", "a.iso"] }),
    power: entity("button.power", "unknown"),
    ctrl_alt_del: entity("button.cad", "unknown"),
  };
  const callService = vi.fn().mockResolvedValue(undefined);
  const hass: HomeAssistant = {
    language,
    states: Object.fromEntries(Object.values(states).map((s) => [s.entity_id, s])),
    entities: Object.fromEntries(
      Object.entries(states).map(([key, s]) => [
        s.entity_id,
        {
          entity_id: s.entity_id,
          device_id: "dev",
          platform: "ruepp_blikvm",
          translation_key: key,
        },
      ]),
    ),
    formatEntityState: (s) => s.state,
    formatEntityName: (s) => s.entity_id,
    callService,
    hassUrl: (path) => path,
  };
  return { hass, callService };
}

async function render(type: string, hass: HomeAssistant, deviceId = "dev") {
  const card = document.createElement(type) as BlikvmCard;
  card.setConfig({ type: `custom:${type}`, device_id: deviceId });
  card.hass = hass;
  document.body.append(card);
  await card.updateComplete;
  return card.shadowRoot!;
}

async function screenOf(root: ShadowRoot) {
  const screen = root.querySelector("ruepp-blikvm-screen")!;
  await (screen as BlikvmCard).updateComplete;
  return screen.shadowRoot!;
}

const button = (root: ShadowRoot, text: string) =>
  [...root.querySelectorAll("button")].find((b) => b.textContent?.trim() === text)!;

afterEach(() => document.body.replaceChildren());

describe("BliKVM cards", () => {
  it("explain a missing device", async () => {
    const root = await render("ruepp-blikvm-info-card", fakeHass("de").hass, "other");
    expect(root.textContent).toContain("Wähle ein Ruepp-BliKVM-Gerät");
  });

  it("stream the camera and switch the channel", async () => {
    const { hass, callService } = fakeHass();
    const root = await render("ruepp-blikvm-screen-card", hass);
    const image = (await screenOf(root)).querySelector("img");
    expect(image?.getAttribute("src")).toBe(
      "/api/camera_proxy_stream/camera.screen?token=abc",
    );
    const select = root.querySelector("select")!;
    select.value = "1";
    select.dispatchEvent(new Event("change"));
    expect(callService).toHaveBeenCalledWith("select", "select_option", {
      entity_id: "select.channel",
      option: "1",
    });
  });

  it("forward no input until control is switched on", async () => {
    const { hass, callService } = fakeHass();
    const screen = await screenOf(await render("ruepp-blikvm-screen-card", hass));
    const frame = screen.querySelector(".frame")!;
    const key = () => frame.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyA" }));
    key();
    frame.dispatchEvent(new MouseEvent("click"));
    await Promise.resolve();
    expect(callService).not.toHaveBeenCalled();

    screen.querySelector<HTMLButtonElement>(".toggle")!.click();
    key();
    await vi.waitFor(() =>
      expect(callService).toHaveBeenCalledWith("ruepp_blikvm", "send_keys", {
        device_id: "dev",
        keys: ["KeyA"],
      }),
    );
  });

  it("fill the window where there is no full screen", async () => {
    const { hass, callService } = fakeHass();
    const screen = await screenOf(await render("ruepp-blikvm-screen-card", hass));
    const element = screen.host as BlikvmCard;
    screen.querySelector<HTMLButtonElement>(".fullscreen")!.click();
    await element.updateComplete;
    expect(screen.querySelector(".frame.expanded")).not.toBeNull();
    const toggle = screen.querySelector<HTMLButtonElement>(".tools .toggle")!;
    toggle.click();
    await element.updateComplete;
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
    // Keys on the tools stay in the browser.
    toggle.dispatchEvent(new KeyboardEvent("keydown", { code: "Enter", bubbles: true }));
    screen.querySelector<HTMLButtonElement>(".close")!.click();
    await element.updateComplete;
    expect(screen.querySelector(".frame.expanded")).toBeNull();
    expect(callService).not.toHaveBeenCalled();
  });

  it("need a second click for the power button", async () => {
    const { hass, callService } = fakeHass();
    const root = await render("ruepp-blikvm-control-card", hass);
    button(root, "button.power").click();
    expect(callService).not.toHaveBeenCalled();
    button(root, "button.power").click();
    expect(callService).toHaveBeenCalledWith("button", "press", {
      entity_id: "button.power",
    });
  });

  it("clear typed text after sending", async () => {
    const { hass, callService } = fakeHass("de");
    const root = await render("ruepp-blikvm-control-card", hass);
    const area = root.querySelector("textarea")!;
    area.value = "geheim";
    area.dispatchEvent(new Event("input"));
    await (root.host as BlikvmCard).updateComplete;
    root.querySelector<HTMLButtonElement>(".send")!.click();
    expect(callService).toHaveBeenCalledWith("ruepp_blikvm", "send_text", {
      device_id: "dev",
      text: "geheim",
      layout: "de-DE",
    });
    await vi.waitFor(() => expect(area.value).toBe(""));
  });
});

describe("keys", () => {
  const press = (code: string, extra = {}) => ({
    code,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    metaKey: false,
    getModifierState: () => false,
    ...extra,
  });

  it("builds chords", () => {
    expect(chord(press("KeyC", { ctrlKey: true }))).toEqual(["ControlLeft", "KeyC"]);
  });

  it("keeps AltGr apart from Control+Alt", () => {
    const event = press("KeyQ", {
      ctrlKey: true,
      altKey: true,
      getModifierState: () => true,
    });
    expect(chord(event)).toEqual(["AltRight", "KeyQ"]);
  });

  it("ignores keys the device does not know", () => {
    expect(isSupportedKey("MediaPlayPause")).toBe(false);
    expect(isSupportedKey("F12")).toBe(true);
  });
});

describe("pointer", () => {
  const box = { left: 0, top: 0, width: 1000, height: 1000 };
  const wide = { width: 1920, height: 960 };

  it("measures on the picture, not on the bars around it", () => {
    const point = pointOnPicture(box, wide, 250, 500);
    expect(point?.x).toBeCloseTo(0.25);
    expect(point?.y).toBeCloseTo(0.5);
    expect(pointOnPicture(box, wide, 500, 100)).toBeUndefined();
  });
});

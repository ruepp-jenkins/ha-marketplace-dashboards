import type { HassEntity, HomeAssistant } from "../shared/types";

export const DOMAIN = "ruepp_blikvm";

/** The entities of one BliKVM, by the translation key the integration gives them. */
export interface BlikvmDevice {
  get(key: string): HassEntity | undefined;
  wake: HassEntity[];
}

export function blikvmDevice(hass: HomeAssistant, deviceId: string): BlikvmDevice {
  const found = new Map<string, HassEntity>();
  const wake: HassEntity[] = [];
  for (const entry of Object.values(hass.entities)) {
    if (entry?.platform !== DOMAIN || entry.device_id !== deviceId) continue;
    const state = hass.states[entry.entity_id];
    if (!state || !entry.translation_key) continue;
    if (entry.translation_key === "wake") wake.push(state);
    else found.set(entry.translation_key, state);
  }
  return { get: (key) => found.get(key), wake };
}

export function firstBlikvmDeviceId(hass: HomeAssistant): string {
  return (
    Object.values(hass.entities).find((entry) => entry?.platform === DOMAIN)?.device_id ??
    ""
  );
}

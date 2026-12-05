// Only the parts of the Home Assistant frontend API that the cards use.
// https://contributors.home-assistant.io/frontend/reference/hass-object/

export interface HassEntity {
  entity_id: string;
  state: string;
  attributes: {
    friendly_name?: string;
    options?: string[];
    access_token?: string;
  };
}

export interface HassEntityRegistryEntry {
  entity_id: string;
  device_id?: string;
  platform?: string;
  translation_key?: string;
}

export interface HomeAssistant {
  language: string;
  states: Record<string, HassEntity | undefined>;
  entities: Record<string, HassEntityRegistryEntry | undefined>;
  formatEntityState(stateObj: HassEntity): string;
  formatEntityName(stateObj: HassEntity, name: { type: "entity" }): string;
  callService(
    domain: string,
    service: string,
    data: Record<string, unknown>,
  ): Promise<unknown>;
  hassUrl(path: string): string;
}

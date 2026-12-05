// Only the parts of the Home Assistant frontend API that the cards use.
// https://contributors.home-assistant.io/frontend/reference/hass-object/

export interface HassEntity {
  entity_id: string;
  state: string;
  attributes: { friendly_name?: string };
}

export interface HomeAssistant {
  language: string;
  states: Record<string, HassEntity | undefined>;
  formatEntityState(stateObj: HassEntity): string;
}

interface CardRegistration {
  type: `ruepp-${string}`;
  name: string;
  description: string;
  preview: boolean;
  documentationURL: string;
}

declare global {
  interface Window {
    customCards?: CardRegistration[];
  }
}

/** Defines a card element once and lists it in the card picker. */
export function registerCard(
  element: CustomElementConstructor,
  card: Omit<CardRegistration, "preview" | "documentationURL">,
): void {
  if (customElements.get(card.type)) return;
  customElements.define(card.type, element);
  window.customCards ??= [];
  window.customCards.push({
    ...card,
    preview: true,
    documentationURL: "https://github.com/ruepp-jenkins/ha-marketplace-dashboards",
  });
}

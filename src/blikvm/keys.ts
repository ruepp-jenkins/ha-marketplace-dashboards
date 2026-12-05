// KeyboardEvent.code values the device understands.
const NAMED = [
  "Enter Escape Backspace Tab Space Minus Equal BracketLeft BracketRight Backslash",
  "Semicolon Quote Backquote Comma Period Slash CapsLock PrintScreen ScrollLock Pause",
  "Insert Home PageUp Delete End PageDown ArrowRight ArrowLeft ArrowDown ArrowUp",
  "NumLock NumpadDivide NumpadMultiply NumpadSubtract NumpadAdd NumpadEnter",
  "NumpadDecimal NumpadEqual IntlBackslash ContextMenu",
]
  .join(" ")
  .split(" ");

const MODIFIER = /^(Control|Shift|Alt|Meta)(Left|Right)$/;
const SERIES = /^(Key[A-Z]|Digit\d|Numpad\d|F([1-9]|1[0-2]))$/;

export const isModifier = (code: string): boolean => MODIFIER.test(code);

export const isSupportedKey = (code: string): boolean =>
  isModifier(code) || SERIES.test(code) || NAMED.includes(code);

/** The chord of a key press: the held modifiers followed by the key. */
export function chord(
  event: Pick<
    KeyboardEvent,
    "code" | "ctrlKey" | "shiftKey" | "altKey" | "metaKey" | "getModifierState"
  >,
): string[] {
  // AltGr arrives as Control+Alt on some systems, but is a key of its own.
  if (event.getModifierState("AltGraph")) {
    return [...(event.shiftKey ? ["ShiftLeft"] : []), "AltRight", event.code];
  }
  return [
    ...(event.ctrlKey ? ["ControlLeft"] : []),
    ...(event.shiftKey ? ["ShiftLeft"] : []),
    ...(event.altKey ? ["AltLeft"] : []),
    ...(event.metaKey ? ["MetaLeft"] : []),
    event.code,
  ];
}

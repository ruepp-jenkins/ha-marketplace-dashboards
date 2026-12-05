import de from "./de.json";
import en from "./en.json";

export type TranslationKey = {
  [Group in keyof typeof en]: `${Group}.${keyof (typeof en)[Group] & string}`;
}[keyof typeof en];

type Table = Record<string, Record<string, string>>;

const TABLES: Record<string, Table> = { en, de };

/** Translates a key into the given language and falls back to English. */
export function localize(
  language: string | undefined,
  key: TranslationKey,
  values: Record<string, string> = {},
): string {
  const [group = "", name = ""] = key.split(".");
  const base = language?.split("-")[0] ?? "en";
  const text = TABLES[base]?.[group]?.[name] ?? (en as Table)[group]?.[name] ?? key;
  return text.replace(/\{(\w+)\}/g, (match, token: string) => values[token] ?? match);
}

// Checks what neither the compiler nor the tests cover: release metadata and translations.
import { existsSync, readFileSync, readdirSync } from "node:fs";

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const keys = (value, prefix = "") =>
  Object.entries(value).flatMap(([key, child]) =>
    typeof child === "object" ? keys(child, `${prefix}${key}.`) : [`${prefix}${key}`],
  );

const errors = [];
const { version } = readJson("package.json");
const hacs = readJson("hacs.json");

if (!/^\d+\.\d+\.\d+$/.test(version)) errors.push(`invalid version: ${version}`);
if (!hacs.name.startsWith("Ruepp "))
  errors.push("hacs.json name must start with 'Ruepp '");
if (!existsSync(`dist/${hacs.filename}`)) errors.push(`dist/${hacs.filename} is missing`);
if (!readFileSync("CHANGELOG.md", "utf8").includes(`## ${version}`)) {
  errors.push(`CHANGELOG.md has no section for ${version}`);
}

const english = keys(readJson("src/localize/en.json")).sort().join();
if (keys(readJson("src/localize/de.json")).sort().join() !== english) {
  errors.push("en.json and de.json do not have the same keys");
}

for (const file of readdirSync("src/cards")) {
  if (!/^ruepp-[a-z0-9-]+-card\.ts$/.test(file)) {
    errors.push(`card file must be named ruepp-<name>-card.ts: ${file}`);
  }
}

if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log("Validation passed");

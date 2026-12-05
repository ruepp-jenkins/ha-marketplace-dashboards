// Publishes the GitHub release for the version in package.json, once.
// The Marketplace only sees published releases, so the release stays a draft
// until its asset is uploaded.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const REPOSITORY = "ruepp-jenkins/ha-marketplace-dashboards";
const ASSET = "ruepp-dashboards.js";

export async function release({ version, commit, token, asset, dryRun, fetch }) {
  if (version === "0.0.0") return "skipped";
  if (!token || !commit) throw new Error("GITHUB_TOKEN and GIT_COMMIT are required");

  const api = async (url, options = {}) => {
    const response = await fetch(url, {
      ...options,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...options.headers,
      },
    });
    if (!response.ok) {
      throw new Error(`${options.method ?? "GET"} ${url}: HTTP ${response.status}`);
    }
    return response.status === 204 ? undefined : response.json();
  };

  const base = `https://api.github.com/repos/${REPOSITORY}/releases`;
  // The list contains drafts too, unlike the lookup by tag.
  const existing = (await api(`${base}?per_page=100`)).filter(
    (entry) => entry.tag_name === version,
  );
  if (existing.some((entry) => !entry.draft)) return "exists";
  if (dryRun) return "dry-run";

  // A draft is left over from a failed run.
  for (const draft of existing) await api(`${base}/${draft.id}`, { method: "DELETE" });

  const created = await api(base, {
    method: "POST",
    body: JSON.stringify({
      tag_name: version,
      target_commitish: commit,
      name: version,
      draft: true,
      generate_release_notes: true,
    }),
  });
  const upload = created.upload_url.replace(/\{.*\}$/, "");
  await api(`${upload}?name=${ASSET}`, {
    method: "POST",
    headers: { "Content-Type": "text/javascript" },
    body: asset,
  });
  await api(`${base}/${created.id}`, {
    method: "PATCH",
    body: JSON.stringify({ draft: false }),
  });
  return "published";
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { version } = JSON.parse(readFileSync("package.json", "utf8"));
  const result = await release({
    version,
    commit: process.env.GIT_COMMIT,
    token: process.env.GITHUB_TOKEN,
    asset: readFileSync(`dist/${ASSET}`),
    dryRun: process.env.DRY_RUN === "1",
    fetch,
  });
  console.log(`Release ${version}: ${result}`);
}

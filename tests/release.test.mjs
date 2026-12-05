import { describe, expect, it } from "vitest";

import { release } from "../scripts/release.mjs";

function fakeGitHub(releases) {
  const calls = [];
  const fetch = async (url, options = {}) => {
    const method = options.method ?? "GET";
    calls.push(method);
    const body = method === "GET" ? releases : { id: 1, upload_url: "u{?name}" };
    return { ok: true, status: 200, json: async () => body };
  };
  return { calls, fetch };
}

const input = { version: "1.0.0", commit: "abc", token: "t", asset: "js" };

describe("release", () => {
  it("creates a draft, uploads the asset, then publishes", async () => {
    const github = fakeGitHub([]);
    expect(await release({ ...input, fetch: github.fetch })).toBe("published");
    expect(github.calls).toEqual(["GET", "POST", "POST", "PATCH"]);
  });

  it("leaves a published version alone", async () => {
    const github = fakeGitHub([{ tag_name: "1.0.0", draft: false }]);
    expect(await release({ ...input, fetch: github.fetch })).toBe("exists");
    expect(github.calls).toEqual(["GET"]);
  });

  it("replaces a leftover draft", async () => {
    const github = fakeGitHub([{ id: 7, tag_name: "1.0.0", draft: true }]);
    await release({ ...input, fetch: github.fetch });
    expect(github.calls[1]).toBe("DELETE");
  });

  it("writes nothing in a dry run", async () => {
    const github = fakeGitHub([]);
    expect(await release({ ...input, dryRun: true, fetch: github.fetch })).toBe(
      "dry-run",
    );
    expect(github.calls).toEqual(["GET"]);
  });
});

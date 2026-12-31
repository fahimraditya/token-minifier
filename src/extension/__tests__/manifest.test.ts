import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { PROVIDERS } from "../../lib/settings";

const manifest = JSON.parse(
  readFileSync(resolve(process.cwd(), "extension/public/manifest.json"), "utf8"),
) as {
  manifest_version: number;
  version: string;
  action: { default_popup: string };
  host_permissions: string[];
  permissions?: string[];
};

describe("Chrome extension manifest", () => {
  it("is a Manifest V3 popup extension that matches the package version", () => {
    const pkg = JSON.parse(
      readFileSync(resolve(process.cwd(), "package.json"), "utf8"),
    ) as { version: string };
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.version).toBe(pkg.version);
    expect(manifest.action.default_popup).toBe("index.html");
    expect(manifest.permissions ?? []).toEqual([]);
  });

  it("grants host access for every preset provider endpoint", () => {
    for (const provider of PROVIDERS) {
      if (!provider.endpoint) continue;
      const origin = `${new URL(provider.endpoint).origin}/*`;
      expect(manifest.host_permissions).toContain(origin);
    }
  });
});

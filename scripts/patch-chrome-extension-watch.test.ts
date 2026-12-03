import { describe, expect, it } from "bun:test";
import { existsSync, readFileSync } from "fs";
import { join } from "path";

const root = join(import.meta.dir, "..");
const MARKER = "/* expressiontab-patch:#1-watch-input */";
const esm = join(
  root,
  "node_modules/vite-plugin-chrome-extension/lib/index-esm.js"
);
const cjs = join(
  root,
  "node_modules/vite-plugin-chrome-extension/lib/index-cjs.js"
);
const patchScript = join(root, "scripts/patch-chrome-extension-watch.mjs");

describe("patch-chrome-extension-watch (#1)", () => {
  it("patch script exists and documents the rollup input bug", () => {
    const src = readFileSync(patchScript, "utf8");
    expect(src).toContain("You must supply options.input");
    expect(src).toContain("inputHasManifest");
    expect(src).toContain("inputEmpty");
    expect(src).toContain(MARKER);
  });

  it("ensure-deps invokes the watch patch after lib/ check", () => {
    const src = readFileSync(join(root, "scripts/ensure-deps.mjs"), "utf8");
    expect(src).toContain("patch-chrome-extension-watch.mjs");
  });

  it("node_modules plugin re-resolves when input is {} or still has manifest", () => {
    expect(existsSync(esm)).toBe(true);
    expect(existsSync(cjs)).toBe(true);
    for (const file of [esm, cjs]) {
      const body = readFileSync(file, "utf8");
      expect(body).toContain(MARKER);
      expect(body).toContain("inputHasManifest");
      expect(body).toContain("inputEmpty");
    }
  });
});

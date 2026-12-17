import { describe, expect, it } from "bun:test";
import { readFileSync } from "fs";
import { join } from "path";

describe("tooltip ui module", () => {
  it("exports Root/Tooltip/Bubble/List from index", () => {
    // Проверяем публичный API модуля (без монтирования Svelte в bun:test)
    const index = readFileSync(
      join(import.meta.dir, "index.ts"),
      "utf8"
    );
    expect(index).toContain('from "./Tooltip.svelte"');
    expect(index).toContain('from "./BubbleTooltip.svelte"');
    expect(index).toContain('from "./ListTooltip.svelte"');
    expect(index).toContain("Tooltip");
    expect(index).toContain("Bubble");
    expect(index).toContain("List");
  });

  it("Tooltip.svelte forceClose always releases claim; no fade outro", () => {
    const src = readFileSync(
      join(import.meta.dir, "Tooltip.svelte"),
      "utf8"
    );
    expect(src).toContain('role="tooltip"');
    expect(src).toContain("delayDuration");
    expect(src).toContain("disabled");
    expect(src).toContain("closeOnScroll");
    expect(src).toContain("use:tooltipPortal");
    expect(src).toContain("position: fixed");
    expect(src).toContain("claimActiveTooltip");
    // List: forceClose на scroll; Bubble: syncPos
    expect(src).toContain("forceClose");
    expect(src).toContain("onScrollOrResize");
    expect(src).toContain('addEventListener("scroll"');
    // Без fade — иначе сирота на layer при destroy меню
    expect(src).not.toContain("transition:fade");
    expect(src).toContain("claimToken = 0");
  });

  it("BubbleTooltip keeps tip on scroll; ListTooltip closes", () => {
    const bubble = readFileSync(
      join(import.meta.dir, "BubbleTooltip.svelte"),
      "utf8"
    );
    const list = readFileSync(
      join(import.meta.dir, "ListTooltip.svelte"),
      "utf8"
    );
    expect(bubble).toContain("closeOnScroll={false}");
    expect(bubble).toContain("{image}");
    expect(list).toContain("closeOnScroll={true}");
    // Lined tip тоже с preview image
    expect(list).toContain("{image}");
    expect(list).toContain("export let image");
  });

  it("Tooltip supports optional preview image", () => {
    const src = readFileSync(
      join(import.meta.dir, "Tooltip.svelte"),
      "utf8"
    );
    expect(src).toContain("export let image");
    expect(src).toContain("tooltip-image");
    expect(src).toContain("has-image");
  });
});

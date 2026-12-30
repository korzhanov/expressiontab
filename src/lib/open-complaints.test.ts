import { describe, expect, it } from "bun:test";
import { readFileSync } from "fs";
import { join } from "path";
import { buildBookmarkIndex } from "./bookmarks";
import type { BookmarkNode } from "./bookmarks";
import {
  buildHostBubbles,
  createBubbleWorld,
} from "./bubble-physics";

const W = 1400;
const H = 800;

function historyFor(hosts: string[]): BookmarkNode[] {
  return hosts.map((h, i) => ({
    url: `https://${h}/page`,
    title: `Page ${h}`,
    visitCount: 5 + i,
    lastVisitTime: Date.now() - i * 1000,
  }));
}

function bubblesFor(nodes: BookmarkNode[]) {
  const idx = buildBookmarkIndex(nodes, []);
  return buildHostBubbles({
    bookmarkList: idx.bookmarkList,
    nodesList: idx.nodesList,
    width: W,
    height: H,
  });
}

const BASE = Array.from({ length: 64 }, (_, i) => `site${i}.example`);

describe("open complaint: subdomain bubbles", () => {
  it("www and non-www of one site share one bubble", () => {
    const bubbles = bubblesFor(
      historyFor(["wikipedia.org", "www.wikipedia.org", "youtube.com", "www.youtube.com"])
    );
    const bare = bubbles.map((b) => b.host.replace(/^www\./, ""));
    expect(new Set(bare).size).toBe(bubbles.length);
  });

  it("64 distinct sites with www variants produce 64 bubbles, not 128", () => {
    const hosts = BASE.flatMap((h) => [h, `www.${h}`]);
    const bubbles = bubblesFor(historyFor(hosts));
    expect(bubbles.length).toBe(BASE.length);
  });
});

describe("open complaint: bubble accessibility", () => {
  it("every host bubble has aria-label or title in BubbleDot", () => {
    const src = readFileSync(join(import.meta.dir, "BubbleDot.svelte"), "utf8");
    expect(src).toMatch(/aria-label=|title=/);
  });
});

describe("open complaint: heavy physics", () => {
  it("64-bubble simulation tick stays within a 16 ms frame budget", () => {
    const bubbles = bubblesFor(historyFor(BASE));
    const world = createBubbleWorld({ nodes: bubbles, width: W, height: H });
    world.simulation.stop();
    for (let i = 0; i < 30; i++) world.simulation.tick();
    const t0 = performance.now();
    const TICKS = 120;
    for (let i = 0; i < TICKS; i++) world.simulation.tick();
    const perTick = (performance.now() - t0) / TICKS;
    console.log(`physics: ${perTick.toFixed(3)} ms per tick (64 bubbles)`);
    expect(perTick).toBeLessThan(16);
  });
});

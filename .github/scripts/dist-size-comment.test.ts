import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vite-plus/test";
import {
  area,
  attribute,
  chunkKey,
  collect,
  normalize,
  render,
  type Sizes,
} from "./dist-size-comment";

const report = {
  tag: "0.2.2.6",
  tagUrl: "https://example.test/tag",
  headUrl: "https://example.test/head",
};

const sizes = (entries: Record<string, number>): Sizes => new Map(Object.entries(entries));

const rowOf = (markdown: string, name: string): string | undefined =>
  markdown.split("\n").find((line) => line.startsWith(`| ${name} |`));

describe("collect", () => {
  test("lists every file with its byte size and forward-slash path", () => {
    const root = mkdtempSync(join(tmpdir(), "dist-size-"));
    try {
      mkdirSync(join(root, "mods/orca"), { recursive: true });
      writeFileSync(join(root, "mods/orca/main.js"), "12345");
      writeFileSync(join(root, "settings.json"), "{}");
      expect([...collect(root)].sort()).toEqual([
        ["mods/orca/main.js", 5],
        ["settings.json", 2],
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("chunkKey", () => {
  test.each([
    { path: "mods/orca/lazy-Files-afcf3b3f.js", expected: "mods/orca/lazy-Files.js" },
    {
      path: "mods/orca/lazy-agent-config-view-a9889d90.js",
      expected: "mods/orca/lazy-agent-config-view.js",
    },
    { path: "mods/orca/main.js", expected: "mods/orca/main.js" },
  ])("$path becomes $expected", ({ path, expected }) => {
    expect(chunkKey(path)).toBe(expected);
  });

  test("normalize sums sizes by chunk key", () => {
    expect(
      normalize(
        sizes({
          "mods/orca/lazy-Files-aaaaaaaa.js": 10,
          "mods/orca/lazy-Files-bbbbbbbb.js": 5,
          "mods/orca/main.js": 100,
        }),
      ),
    ).toEqual(
      sizes({
        "mods/orca/lazy-Files.js": 15,
        "mods/orca/main.js": 100,
      }),
    );
  });
});

describe("attribute", () => {
  test("charges each segment to its source up to the next segment or line end", () => {
    expect(
      attribute("abcdef\nxy", {
        sources: ["../../src/a.ts", "../../src/b.ts"],
        mappings: "AAAA,GCAA;ADAA",
      }),
    ).toEqual(
      new Map([
        ["../../src/a.ts", 5],
        ["../../src/b.ts", 3],
      ]),
    );
  });
});

describe("area", () => {
  test.each([
    {
      source: "../../../../src/app/pages/tasks/Tasks.herdr",
      expected: "src/app/pages/tasks",
    },
    { source: "../../src/settings/x.ts", expected: "src/settings/x.ts" },
  ])("$source becomes $expected", ({ source, expected }) => {
    expect(area(source)).toBe(expected);
  });
});

describe("render", () => {
  test.each([
    {
      name: "a smaller mod bundle shows a negative delta and percentage",
      base: { "mods/orca/main.js": 1000 },
      head: { "mods/orca/main.js": 900 },
      row: "mods/orca/main.js",
      expected: "| mods/orca/main.js | 1,000 | 900 | −100 | −10.0% |",
    },
    {
      name: "a larger mod bundle shows a positive delta and percentage",
      base: { "mods/orca/main.js": 1000 },
      head: { "mods/orca/main.js": 1250 },
      row: "mods/orca/main.js",
      expected: "| mods/orca/main.js | 1,000 | 1,250 | +250 | +25.0% |",
    },
    {
      name: "an unchanged mod bundle shows zero",
      base: { "mods/orca/pi-provider.js": 788 },
      head: { "mods/orca/pi-provider.js": 788 },
      row: "mods/orca/pi-provider.js",
      expected: "| mods/orca/pi-provider.js | 788 | 788 | 0 | 0.0% |",
    },
    {
      name: "a mod bundle that only exists on the head is new",
      base: {},
      head: { "mods/orca/extra.js": 40 },
      row: "mods/orca/extra.js",
      expected: "| mods/orca/extra.js | 0 | 40 | +40 | new |",
    },
    {
      name: "a mod bundle that only exists on the tag is removed",
      base: { "mods/orca/old.js": 40 },
      head: {},
      row: "mods/orca/old.js",
      expected: "| mods/orca/old.js | 40 | 0 | −40 | −100.0% |",
    },
  ])("$name", ({ base, head, row, expected }) => {
    expect(rowOf(render(sizes(base), sizes(head), report), row)).toBe(expected);
  });

  test("groups everything outside mods JS by extension and keeps the JS total separate", () => {
    const markdown = render(
      sizes({
        "mods/orca/main.js": 1000,
        "mods/orca/assets/logo.svg": 100,
        "mods/orca/assets/old.png": 50,
        "settings.json": 10,
      }),
      sizes({
        "mods/orca/main.js": 900,
        "mods/orca/assets/logo.svg": 300,
        "settings.json": 10,
      }),
      report,
    );
    expect(rowOf(markdown, "svg")).toBe("| svg | 100 | 300 | +200 | +200.0% |");
    expect(rowOf(markdown, "png")).toBe("| png | 50 | 0 | −50 | −100.0% |");
    expect(rowOf(markdown, "json")).toBe("| json | 10 | 10 | 0 | 0.0% |");
    expect(rowOf(markdown, "**Total mods JS**")).toBe(
      "| **Total mods JS** | **1,000** | **900** | **−100** | **−10.0%** |",
    );
    expect(rowOf(markdown, "**Total everything else**")).toBe(
      "| **Total everything else** | **160** | **310** | **+150** | **+93.8%** |",
    );
    expect(rowOf(markdown, "**Total dist**")).toBe(
      "| **Total dist** | **1,160** | **1,210** | **+50** | **+4.3%** |",
    );
    expect(rowOf(markdown, "mods JS")).toBe("| mods JS | 1,000 | 900 | −100 | −10.0% |");
  });

  test("lists the largest non-JS changes first and counts added and removed files", () => {
    const markdown = render(
      sizes({ "a.svg": 10, "b.png": 500, "c.json": 5 }),
      sizes({ "a.svg": 12, "d.svg": 300, "c.json": 5 }),
      report,
    );
    expect(markdown).toContain("### Largest changes outside mods JS (1 added, 1 removed)");
    const order = markdown
      .split("\n")
      .filter((line) => /^\| [a-d]\.(svg|png|json) \|/.test(line))
      .map((line) => line.split(" | ")[0]?.slice(2));
    expect(order).toEqual(["b.png", "d.svg", "a.svg"]);
  });

  test("reports startup versus lazy JS and lists chunks by normalized name", () => {
    const markdown = render(
      sizes({ "mods/orca/main.js": 870242 }),
      sizes({
        "mods/orca/main.js": 557335,
        "mods/orca/lazy-Files-afcf3b3f.js": 54775,
      }),
      report,
    );
    expect(markdown).toContain("### Startup vs lazy JS");
    expect(rowOf(markdown, "startup")).toBe("| startup | 870,242 | 557,335 | −312,907 | −36.0% |");
    expect(rowOf(markdown, "lazy")).toBe("| lazy | 0 | 54,775 | +54,775 | new |");
    expect(rowOf(markdown, "mods/orca/lazy-Files.js")).toBe(
      "| mods/orca/lazy-Files.js | 0 | 54,775 | +54,775 | new |",
    );
  });

  test("adds a top-15 attribution table sorted by bytes", () => {
    const attribution = new Map(
      Array.from({ length: 20 }, (_, index) => [
        `../../src/area${index}/file.ts`,
        (20 - index) * 100,
      ]),
    );
    const markdown = render(sizes({}), sizes({ "mods/orca/main.js": 557335 }), report, attribution);
    expect(markdown).toContain("### What the head main.js is made of");
    expect(rowOf(markdown, "src/area0/file.ts")).toBe("| src/area0/file.ts | 2,000 |");
    expect(rowOf(markdown, "src/area19/file.ts")).toBeUndefined();
    const section = markdown.split("### What the head main.js is made of")[1] ?? "";
    const rows = section.split("\n").filter((text) => /^\| src\/area\d+\/file\.ts \|/.test(text));
    expect(rows).toHaveLength(15);
    expect(rows[14]).toBe("| src/area14/file.ts | 600 |");
  });

  test("starts with the marker the workflow uses to find its own comment and links the tag", () => {
    const markdown = render(sizes({}), sizes({}), report);
    expect(markdown.split("\n")[0]).toBe("<!-- herdr-dist-size-report -->");
    expect(markdown).toContain("[0.2.2.6](https://example.test/tag)");
    expect(markdown).toContain("[this branch](https://example.test/head)");
  });
});

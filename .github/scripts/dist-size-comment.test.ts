import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, test } from "vite-plus/test";
import { collect, render, type Sizes } from "./dist-size-comment";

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

  test("starts with the marker the workflow uses to find its own comment and links the tag", () => {
    const markdown = render(sizes({}), sizes({}), report);
    expect(markdown.split("\n")[0]).toBe("<!-- herdr-dist-size-report -->");
    expect(markdown).toContain("[0.2.2.6](https://example.test/tag)");
    expect(markdown).toContain("[this branch](https://example.test/head)");
  });
});

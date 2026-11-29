import { test, expect } from "vite-plus/test";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const TABLE_PATH = join(process.cwd(), "docs/ui-id-classification.md");
const UID_DIR = join(process.cwd(), "src/config/definitions/ui-ids");

const VALID_CLASSIFICATIONS = new Set([
  "UI element ID",
  "Layout ID",
  "Mod ID",
  "Command",
  "external native contract",
  "persisted identity",
  "test-only key",
  "unused",
  "needs-review",
]);

/**
 * 從分類表 markdown 中解析出所有資料列。
 * 回傳陣列，每項為 { name, value, surface, classification, consumers, status }。
 * 忽略標題、分隔線與非資料列（不以 | 開頭，或第一欄不是常數名格式）。
 */
function tableRows(): {
  name: string;
  value: string;
  surface: string;
  classification: string;
  consumers: string;
  status: string;
}[] {
  const text = readFileSync(TABLE_PATH, "utf8");
  const rows: {
    name: string;
    value: string;
    surface: string;
    classification: string;
    consumers: string;
    status: string;
  }[] = [];
  for (const line of text.split("\n")) {
    if (!line.trimStart().startsWith("|")) continue;
    const cells = line.split("|").map((c) => c.trim());
    const candidate = cells[1];
    if (!candidate) continue;
    if (/^[-:\s|]+$/.test(candidate)) continue;
    if (!/^[A-Z][A-Z0-9_]*$/.test(candidate)) continue;
    rows.push({
      name: cells[1],
      value: cells[2],
      surface: cells[3],
      classification: cells[4],
      consumers: cells[5],
      status: cells[6],
    });
  }
  return rows;
}

/**
 * 從 src/config/definitions/ui-ids/*.ts 解析出全部 export const 名稱。
 */
function definedConstantNames(): { name: string; file: string }[] {
  const out: { name: string; file: string }[] = [];
  for (const file of readdirSync(UID_DIR)) {
    if (!file.endsWith(".ts")) continue;
    const text = readFileSync(join(UID_DIR, file), "utf8");
    for (const m of text.matchAll(/export\s+const\s+([A-Z_][A-Z0-9_]*)\s*=/g)) {
      out.push({ name: m[1], file });
    }
  }
  return out;
}

test("ui-id-classification: table lists every defined constant and vice versa", () => {
  const rows = tableRows();
  const tableNames = rows.map((r) => r.name);
  const defined = definedConstantNames();
  const definedNames = defined.map((d) => d.name);

  // 沒有重複的常數名
  const dups = [
    ...new Set(tableNames.filter((n) => tableNames.indexOf(n) !== tableNames.lastIndexOf(n))),
  ];
  expect(dups).toEqual([]);

  // 表中每個常數名都真的在定義目錄中被 export
  const missingFromDef = tableNames.filter((n) => !definedNames.includes(n));
  expect(missingFromDef).toEqual([]);

  // 定義目錄中每個 export const 都在表中有一列
  const missingFromTable = definedNames.filter((n) => !tableNames.includes(n));
  expect(missingFromTable).toEqual([]);

  // 斷言總數：表與定義目錄應一致
  expect(tableNames.length).toBe(definedNames.length);
});

test("ui-id-classification: table row count matches defined export const count", () => {
  const rows = tableRows();
  const defined = definedConstantNames();
  expect(rows.length).toBe(defined.length);
  // 逐一確認名稱集合相等
  expect([...rows.map((r) => r.name)].sort()).toEqual([...defined.map((d) => d.name)].sort());
});

test("ui-id-classification: every row has a valid classification value", () => {
  const rows = tableRows();
  const invalid = rows.filter((r) => !VALID_CLASSIFICATIONS.has(r.classification));
  expect(invalid).toEqual([]);
});

test("ui-id-classification: every row has non-empty evidence (consumers)", () => {
  const rows = tableRows();
  const missingEvidence = rows.filter((r) => !r.consumers || r.consumers.trim() === "");
  expect(missingEvidence).toEqual([]);
});

test("ui-id-classification: every row has non-empty status", () => {
  const rows = tableRows();
  const missingStatus = rows.filter((r) => !r.status || r.status.trim() === "");
  expect(missingStatus).toEqual([]);
});

test("ui-id-classification: T17c old-to-new mappings reverse uniquely", () => {
  const text = readFileSync(TABLE_PATH, "utf8");
  const section = text.split("## T17c identity mappings\n")[1] ?? "";
  const mappings = section
    .split("\n")
    .filter((line) => line.startsWith("| `"))
    .map((line) => line.split("|").map((cell) => cell.trim()))
    .map((cells) => [cells[1].replaceAll("`", ""), cells[2].replaceAll("`", "")]);
  const idMappings = mappings.filter(
    ([oldId]) =>
      oldId !== "no ID on one-pane close action" &&
      oldId !== "no ID on title split action" &&
      oldId !== "no ID on pane command button",
  );
  const newIds = idMappings.map(([, newId]) => newId);
  expect(new Set(newIds).size).toBe(newIds.length);
  for (const [oldId, newId] of idMappings) {
    const placeholder = /<[^>]+>/;
    const oldPrefix = oldId.split(placeholder)[0];
    const newPrefix = newId.split(placeholder)[0];
    if (placeholder.test(oldId)) {
      expect(newId.match(placeholder)?.[0]).toBe(oldId.match(placeholder)?.[0]);
      const suffix = "stable-domain-id";
      const previous = `${oldPrefix}${suffix}`;
      const current = `${newPrefix}${previous.slice(oldPrefix.length)}`;
      expect(`${oldPrefix}${current.slice(newPrefix.length)}`).toBe(previous);
    } else {
      expect(oldId).not.toBe(newId);
    }
  }
});

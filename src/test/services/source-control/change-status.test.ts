import { expect, it } from "vite-plus/test";
import {
  conflictResolutions,
  readNumstat,
  statusRows,
} from "../../../../src/services/source-control/change-status.js";

it("a deleted-by-both conflict can only keep the deletion", () => {
  expect(conflictResolutions("DD")).toEqual(["keep_deletion"]);
  expect(conflictResolutions("UD")).toEqual(["keep_file", "keep_deletion"]);
  expect(conflictResolutions("UU")).toEqual(["mark_resolved"]);
});

it("a tab inside a path survives the numstat split", async () => {
  const stats = await readNumstat(
    async () => ({ code: 0, stdout: "3\t1\ta\tb\0-\t-\tbin.png\0", stderr: "" }),
    [],
  );
  expect(stats).toEqual({
    "a\tb": { add: 3, del: 1, binary: false },
    "bin.png": { add: 0, del: 0, binary: true },
  });
});

it("a staged and modified file yields one row per section", () => {
  const rows = statusRows("MM file.ts", { "file.ts": { add: 2, del: 0 } }, {});
  expect(rows.map((row) => [row.section, row.status, row.add])).toEqual([
    ["staged", "M", 2],
    ["changes", "M", 0],
  ]);
  expect(statusRows("?? new.ts", {}, {})[0]).toMatchObject({ status: "U", fresh: true });
  expect(statusRows("UU c.ts", {}, {})[0]).toMatchObject({ section: "conflicts", status: "!" });
});

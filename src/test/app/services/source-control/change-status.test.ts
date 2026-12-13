import { expect, it } from "vite-plus/test";
import { conflictResolutions, statusRows } from "@/app/models/source-control/change-status";

it("a deleted-by-both conflict can only keep the deletion", () => {
  expect(conflictResolutions("DD")).toEqual(["keep_deletion"]);
  expect(conflictResolutions("UD")).toEqual(["keep_file", "keep_deletion"]);
  expect(conflictResolutions("UU")).toEqual(["mark_resolved"]);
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

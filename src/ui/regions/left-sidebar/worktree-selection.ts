import type { BranchRow, WorktreeCheckout } from "../../../services/worktrees/helpers.js";

export type SelectableRow = WorktreeCheckout | BranchRow;

export const isCheckout = (row: SelectableRow | undefined): row is WorktreeCheckout =>
  row !== undefined && "path" in row;

export const isBranchRow = (row: SelectableRow | undefined): row is BranchRow =>
  row !== undefined && "held" in row;

export const rowKey = (row: SelectableRow): string => (isCheckout(row) ? row.path : row.branch);

export const filterCheckouts = (
  checkouts: readonly WorktreeCheckout[],
  text: string,
): WorktreeCheckout[] => {
  const filter = text.trim().toLowerCase();
  return checkouts.filter(
    (checkout) =>
      !filter || `${checkout.branch ?? ""} ${checkout.path}`.toLowerCase().includes(filter),
  );
};

export const filterBranches = (branches: readonly BranchRow[], text: string): BranchRow[] => {
  const filter = text.trim().toLowerCase();
  return branches.filter((branch) => !filter || branch.branch.toLowerCase().includes(filter));
};

export const selectedIndex = (
  rows: readonly SelectableRow[],
  selectedKey: string | null,
): number => {
  const index = rows.findIndex((row) => rowKey(row) === selectedKey);
  return index < 0 ? 0 : index;
};

export const steppedSelectionKey = (
  rows: readonly SelectableRow[],
  selectedKey: string | null,
  step: 1 | -1,
): string | null =>
  rows.length
    ? rowKey(rows[(selectedIndex(rows, selectedKey) + step + rows.length) % rows.length])
    : selectedKey;

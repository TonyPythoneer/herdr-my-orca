import { defineModel, type Model } from "@/app/runtime/model";
import type { Context } from "gpui-kit";
import { closeOverlay, spaces } from "herdr";
import { run } from "@/app/apis/native/herdr/core-routing";
import { HERDR__COMMAND_ID } from "@/settings/definitions/herdr-commands";
import {
  WORKSPACE_REVIEW_GROUPS,
  removeSelectedWorktrees,
  minimizeWorkspaceRemoval,
  workspaceIdentity,
  workspaceReviewGroup,
  workspaceRemovalInProgress,
  workspaceSpaceScan,
  type SpaceMeasurement,
  type WorkspaceReviewGroup,
  type WorkspaceSpaceSnapshot,
} from "@/app/stores/workspace/workspace-space";

export const GROUP_LABELS: Record<WorkspaceReviewGroup, string> = {
  "nothing-local": "Nothing local",
  "local-files": "Has local files",
  "cannot-delete": "Can't delete",
};

export const SEARCH_LABEL = "Search name, repo, branch, path, host";
export const workspaceCount = (count: number): string =>
  `${count} workspace${count === 1 ? "" : "s"}`;

export type Step =
  | { kind: "review" }
  | { kind: "confirm"; rows: SpaceMeasurement[] }
  | { kind: "run"; result: string | null };

export class WorkspaceCleanupController {
  search?: Model;
  overlay = "";
  disposed = false;
  group: WorkspaceReviewGroup = "nothing-local";
  selected = new Set<string>();
  expanded = new Set<string>();
  step: Step = { kind: "review" };
  filtersOpen = false;
  hosts = new Set<string | null>();
  sort: "activity" | "name" | "size" = "activity";

  init(overlay: string, cx: Context): void {
    this.overlay = overlay;
    const search = defineModel({
      placeholder: SEARCH_LABEL,
      onUpdateValue: () => this.deselectHiddenRows(),
    });
    this.search = search;
    search.focus();
    cx.spawn((jobCx) => this.refresh(jobCx), { owner: null });
  }

  dispose(): void {
    this.disposed = true;
    if (this.step.kind === "run" && this.step.result === null) minimizeWorkspaceRemoval();
  }

  close(): void {
    if (this.overlay) closeOverlay(this.overlay);
  }

  rescan(cx: Context): void {
    cx.spawn((jobCx) => this.refresh(jobCx), { owner: null });
  }

  snapshot(): WorkspaceSpaceSnapshot {
    return workspaceSpaceScan.snapshot;
  }

  hostOptions(): (string | null)[] {
    return [...new Set(workspaceSpaceScan.snapshot.workspaces.map((row) => row.on))];
  }

  scanning(): boolean {
    return workspaceSpaceScan.snapshot.state === "scanning";
  }

  removalInProgress(): boolean {
    return workspaceRemovalInProgress();
  }

  async refresh(cx: Context): Promise<void> {
    const task = workspaceSpaceScan.start();
    cx.notify();
    await task;
    if (this.disposed) return;
    const current = new Set(
      workspaceSpaceScan.snapshot.workspaces
        .filter((row) => workspaceReviewGroup(row) !== "cannot-delete")
        .map(workspaceIdentity),
    );
    for (const id of this.selected) {
      if (!current.has(id)) this.selected.delete(id);
    }
    cx.notify();
  }

  deselectHiddenRows(): void {
    for (const row of workspaceSpaceScan.snapshot.workspaces) {
      if (!this.matches(row)) this.selected.delete(workspaceIdentity(row));
    }
  }

  matches(row: SpaceMeasurement): boolean {
    if (this.hosts.size && !this.hosts.has(row.on)) return false;
    const query = (this.search?.value() ?? "").trim().toLowerCase();
    return [row.name, row.repo.name, row.branch, row.path, row.on ?? "Local"].some((value) =>
      value?.toLowerCase().includes(query),
    );
  }

  title(): string {
    switch (this.step.kind) {
      case "review":
        return "Review workspaces";
      case "confirm":
        return "Delete workspaces?";
      case "run":
        return "Workspace cleanup";
    }
  }

  emptyMessage(scanning: boolean): string {
    if (scanning) return "Checking workspaces…";
    if (this.hosts.size || this.search?.value().trim()) return "No matching workspaces.";
    return "No workspaces here.";
  }

  reviewGroups(
    workspaces: readonly SpaceMeasurement[],
  ): Map<WorkspaceReviewGroup, SpaceMeasurement[]> {
    const groups = new Map<WorkspaceReviewGroup, SpaceMeasurement[]>([
      ["nothing-local", []],
      ["local-files", []],
      ["cannot-delete", []],
    ]);
    for (const row of workspaces) {
      if (this.matches(row)) groups.get(workspaceReviewGroup(row))?.push(row);
    }
    return groups;
  }

  sortRows(rows: SpaceMeasurement[]): void {
    if (this.sort === "size") rows.sort((a, b) => (b.sizeBytes ?? -1) - (a.sizeBytes ?? -1));
    if (this.sort === "activity")
      rows.sort((a, b) => (a.lastActivityAt ?? 0) - (b.lastActivityAt ?? 0));
  }

  selectedRows(groups: ReadonlyMap<WorkspaceReviewGroup, SpaceMeasurement[]>): SpaceMeasurement[] {
    return [...(groups.get("nothing-local") ?? []), ...(groups.get("local-files") ?? [])].filter(
      (row) => this.selected.has(workspaceIdentity(row)),
    );
  }

  selectGroup(group: WorkspaceReviewGroup): void {
    this.group = group;
  }

  moveGroupFocus(key: string, cx: Context): void {
    const total = WORKSPACE_REVIEW_GROUPS.length;
    const index = WORKSPACE_REVIEW_GROUPS.indexOf(this.group);
    let next: number;
    switch (key) {
      case "left":
        next = (index + total - 1) % total;
        break;
      case "right":
        next = (index + 1) % total;
        break;
      case "home":
        next = 0;
        break;
      case "end":
        next = total - 1;
        break;
      default:
        return;
    }
    this.group = WORKSPACE_REVIEW_GROUPS[next];
    cx.stop_propagation();
    cx.notify();
  }

  toggleFilters(): void {
    this.filtersOpen = !this.filtersOpen;
  }

  setSort(sort: "activity" | "name" | "size"): void {
    this.sort = sort;
  }

  toggleHost(host: string | null): void {
    if (!this.hosts.delete(host)) this.hosts.add(host);
    this.deselectHiddenRows();
  }

  toggleRow(id: string): void {
    if (!this.selected.delete(id)) this.selected.add(id);
  }

  setRowsSelected(rows: readonly SpaceMeasurement[], value: boolean): void {
    for (const row of rows) {
      const id = workspaceIdentity(row);
      if (value) this.selected.add(id);
      else this.selected.delete(id);
    }
  }

  toggleExpanded(id: string): void {
    if (!this.expanded.delete(id)) this.expanded.add(id);
  }

  selectOnly(id: string): void {
    this.selected = new Set([id]);
  }

  askRemoval(rows: SpaceMeasurement[]): void {
    this.step = { kind: "confirm", rows };
  }

  backToReview(): void {
    this.step = { kind: "review" };
  }

  locationOf(row: SpaceMeasurement) {
    return spaces().find((space) => space.folder === row.path && space.machine === row.on);
  }

  goTo(location: { id: string }): void {
    this.close();
    run(HERDR__COMMAND_ID.spaceSelect, { id: location.id });
  }

  evidence(row: SpaceMeasurement): string[] {
    return [...this.workspaceEvidence(row), ...this.fileEvidence(row), ...this.commitEvidence(row)];
  }

  workspaceEvidence(row: SpaceMeasurement): string[] {
    const messages: string[] = [];
    if (row.main) messages.push("Main worktree is protected.");
    if (row.unavailable) messages.push("Git workspace unavailable.");
    if (row.active || row.agentCount || row.terminalCount)
      messages.push("This workspace is in use.");
    if (!row.main && !row.unavailable && row.changedFiles === null)
      messages.push("Git status could not be verified.");
    return messages;
  }

  fileEvidence(row: SpaceMeasurement): string[] {
    return [
      ...(row.changedFiles?.length
        ? [`${row.changedFiles.length} changed files`, ...row.changedFiles]
        : []),
      ...(row.ignoredPaths.length
        ? [`${row.ignoredPaths.length} ignored paths`, ...row.ignoredPaths]
        : []),
    ];
  }

  commitEvidence(row: SpaceMeasurement): string[] {
    const messages: string[] = [];
    if (row.unpublishedCommits === null && !row.main && !row.unavailable)
      messages.push("Commit publication could not be verified.");
    if (row.unpublishedCommits) messages.push(`${row.unpublishedCommits} unpublished commits`);
    return messages;
  }

  startRemoval(step: Extract<Step, { kind: "confirm" }>, cx: Context): void {
    this.step = { kind: "run", result: null };
    cx.spawn((jobCx) => this.removeWorkspaces(step, jobCx), { owner: null });
  }

  async removeWorkspaces(step: Extract<Step, { kind: "confirm" }>, cx: Context): Promise<void> {
    const approvals = Object.fromEntries(
      step.rows.map((row) => [
        workspaceIdentity(row),
        { ignored: row.ignoredPaths, changed: row.changedFiles ?? [] },
      ]),
    );
    const { removed, blocked } = await removeSelectedWorktrees(step.rows, approvals);
    for (const id of removed) this.selected.delete(id);
    this.step = { kind: "run", result: this.removalSummary(step.rows, removed, blocked) };
    if (!this.disposed) await this.refresh(cx);
  }

  removalSummary(
    rows: SpaceMeasurement[],
    removed: string[],
    blocked: Record<string, string | { changed: string[] }>,
  ): string {
    const failures = rows.flatMap((row) => {
      const reason = blocked[workspaceIdentity(row)];
      if (reason === undefined) return [];
      const message =
        typeof reason === "string" ? reason : "Local files changed. Review the workspace again.";
      return [`${row.name} · ${message}`];
    });
    return [`Deleted ${workspaceCount(removed.length)}.`, ...failures].join("\n");
  }
}

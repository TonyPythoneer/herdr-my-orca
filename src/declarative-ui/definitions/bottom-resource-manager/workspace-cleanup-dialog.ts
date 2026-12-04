import { Button, Checkbox, Input, InputState, h_flex, v_flex } from "gpui-base";
import { div, svg, type Context, type NativeElement } from "gpui-kit";
import { closeOverlay, spaces, theme } from "herdr";
import { run } from "../../../services/host-roles/core-routing.js";
import {
  PRODUCT_ASSET__CLOSE_HEADER_SVG,
  PRODUCT_ASSET__REFRESH_CW_SVG,
  PRODUCT_ASSET__SEARCH_TAB_DROPDOWN_SVG,
  PRODUCT_ASSET__SLIDERS_HORIZONTAL_SVG,
  PRODUCT_ASSET__TRASH_SVG,
} from "../../../config/definitions/product-assets.js";
import { HERDR__COMMAND_ID } from "../../../config/definitions/herdr-commands.js";
import * as ids from "../../../config/definitions/ui-ids/workspace-space-ids.js";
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
} from "../../../services/workspace-space/workspace-space.js";
import { themeColor } from "../../extensions/theme-color.js";
import { destructiveColor } from "./resource-manager-actions-menu.js";
import { formatSpaceSize } from "./workspace-space-row.js";

const GROUP_LABELS: Record<WorkspaceReviewGroup, string> = {
  "nothing-local": "Nothing local",
  "local-files": "Has local files",
  "cannot-delete": "Can't delete",
};

const SEARCH_LABEL = "Search name, repo, branch, path, host";
const workspaceCount = (count: number): string => `${count} workspace${count === 1 ? "" : "s"}`;

type Step =
  | { kind: "review" }
  | { kind: "confirm"; rows: SpaceMeasurement[] }
  | { kind: "run"; result: string | null };

export class WorkspaceCleanupDialog {
  private search?: InputState;
  private overlay = "";
  private disposed = false;
  private group: WorkspaceReviewGroup = "nothing-local";
  private selected = new Set<string>();
  private expanded = new Set<string>();
  private step: Step = { kind: "review" };
  private filtersOpen = false;
  private hosts = new Set<string | null>();
  private sort: "activity" | "name" | "size" = "activity";

  init(overlay: string, cx: Context): void {
    this.overlay = overlay;
    const search = InputState.new({ placeholder: SEARCH_LABEL });
    search.on("change", (_event, eventCx) => {
      this.deselectHiddenRows();
      eventCx.notify();
    });
    this.search = search;
    search.focus();
    cx.spawn((jobCx) => this.refresh(jobCx), { owner: null });
  }

  dispose(): void {
    this.disposed = true;
    if (this.step.kind === "run" && this.step.result === null) minimizeWorkspaceRemoval();
  }

  private close(): void {
    if (this.overlay) closeOverlay(this.overlay);
  }

  private async refresh(cx: Context): Promise<void> {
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

  private deselectHiddenRows(): void {
    for (const row of workspaceSpaceScan.snapshot.workspaces) {
      if (!this.matches(row)) this.selected.delete(workspaceIdentity(row));
    }
  }

  private matches(row: SpaceMeasurement): boolean {
    if (this.hosts.size && !this.hosts.has(row.on)) return false;
    const query = (this.search?.value() ?? "").trim().toLowerCase();
    return [row.name, row.repo.name, row.branch, row.path, row.on ?? "Local"].some((value) =>
      value?.toLowerCase().includes(query),
    );
  }

  private button(id: string, label: string, activate: (cx: Context) => void) {
    const t = theme();
    return Button.new(id)
      .role("button")
      .tab_index(0)
      .accessibility_label(label)
      .rounded(6)
      .hover((style) => style.bg(themeColor(t.hover)))
      .on_click((_event, cx) => {
        activate(cx);
        cx.notify();
      });
  }

  private iconButton(id: string, label: string, asset: string, activate: (cx: Context) => void) {
    return this.button(id, label, activate)
      .size(30)
      .items_center()
      .justify_center()
      .child(svg(asset).size(14));
  }

  private title(): string {
    switch (this.step.kind) {
      case "review":
        return "Review workspaces";
      case "confirm":
        return "Delete workspaces?";
      case "run":
        return "Workspace cleanup";
    }
  }

  private emptyMessage(scanning: boolean): string {
    if (scanning) return "Checking workspaces…";
    if (this.hosts.size || this.search?.value().trim()) return "No matching workspaces.";
    return "No workspaces here.";
  }

  render(): NativeElement {
    const t = theme();
    const snapshot = workspaceSpaceScan.snapshot;
    const reviewing = this.step.kind === "review";
    return v_flex()
      .id(ids.WORKSPACE_SPACE__MANAGER_ID)
      .role("dialog")
      .accessibility_label("Review workspaces")
      .size_full()
      .min_h(0)
      .overflow_hidden()
      .text_size(14)
      .bg(themeColor(t.popover))
      .text_color(themeColor(t.foreground))
      .on_mouse_down_out(() => this.close())
      .on_key_down((event, cx) => {
        if (event.key !== "escape") return;
        cx.stop_propagation();
        this.close();
      })
      .child(
        h_flex()
          .h(56)
          .px(16)
          .gap(6)
          .items_center()
          .flex_none()
          .border_b(1)
          .border_color(themeColor(t.border))
          .child(div().flex_1().font_semibold().child(this.title()))
          .when(reviewing, (el) =>
            el.child(
              this.iconButton(
                ids.WORKSPACE_SPACE__REVIEW_REFRESH_ID,
                "Refresh",
                PRODUCT_ASSET__REFRESH_CW_SVG,
                (cx) => {
                  cx.spawn((jobCx) => this.refresh(jobCx), { owner: null });
                },
              ).disabled(snapshot.state === "scanning"),
            ),
          )
          .child(
            this.iconButton(
              ids.WORKSPACE_SPACE__REVIEW_CLOSE_ID,
              "Close",
              PRODUCT_ASSET__CLOSE_HEADER_SVG,
              () => this.close(),
            ),
          ),
      )
      .child(this.step.kind === "review" ? this.review() : this.removal(this.step));
  }

  private review(): NativeElement {
    const snapshot = workspaceSpaceScan.snapshot;
    const groups = this.reviewGroups(snapshot.workspaces);
    const rows = groups.get(this.group) ?? [];
    this.sortRows(rows);
    const selected = this.selectedRows(groups);
    return v_flex()
      .flex_1()
      .min_h(0)
      .child(this.toolbar())
      .when(Boolean(snapshot.error), (el) => el.child(this.reviewError(snapshot.error)))
      .child(this.groupCards(groups))
      .when(this.group !== "cannot-delete", (el) => el.child(this.selectAll(rows)))
      .child(this.reviewList(rows, snapshot.state))
      .child(this.reviewFooter(selected, snapshot.state));
  }

  private reviewGroups(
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

  private sortRows(rows: SpaceMeasurement[]): void {
    if (this.sort === "size") rows.sort((a, b) => (b.sizeBytes ?? -1) - (a.sizeBytes ?? -1));
    if (this.sort === "activity")
      rows.sort((a, b) => (a.lastActivityAt ?? 0) - (b.lastActivityAt ?? 0));
  }

  private selectedRows(
    groups: ReadonlyMap<WorkspaceReviewGroup, SpaceMeasurement[]>,
  ): SpaceMeasurement[] {
    return [...(groups.get("nothing-local") ?? []), ...(groups.get("local-files") ?? [])].filter(
      (row) => this.selected.has(workspaceIdentity(row)),
    );
  }

  private reviewError(error: string | null): NativeElement {
    return div()
      .role("alert")
      .px(16)
      .py(8)
      .text_color(themeColor(theme().blocked))
      .child(error ?? "");
  }

  private reviewList(
    rows: SpaceMeasurement[],
    state: WorkspaceSpaceSnapshot["state"],
  ): NativeElement {
    const t = theme();
    return v_flex()
      .id(ids.WORKSPACE_SPACE__REVIEW_LIST_ID)
      .role("tab_panel")
      .flex_1()
      .min_h(0)
      .overflow_y_scrollbar()
      .when(rows.length === 0, (list) =>
        list.child(
          div()
            .h(192)
            .flex()
            .items_center()
            .justify_center()
            .rounded(10)
            .border_1()
            .border_color(themeColor(t.border))
            .child(this.emptyMessage(state === "scanning")),
        ),
      )
      .children(rows.map((row) => this.row(row)));
  }

  private reviewFooter(
    selected: SpaceMeasurement[],
    state: WorkspaceSpaceSnapshot["state"],
  ): NativeElement {
    const t = theme();
    return h_flex()
      .h(60)
      .px(16)
      .gap(8)
      .items_center()
      .justify_between()
      .flex_none()
      .border_t(1)
      .border_color(themeColor(t.border))
      .child(div().text_color(themeColor(t.muted)).child(`${selected.length} selected`))
      .child(
        this.deleteButton(
          ids.WORKSPACE_SPACE__REVIEW_DELETE_SELECTED_ID,
          `Delete ${workspaceCount(selected.length)}`,
          () => {
            this.step = { kind: "confirm", rows: selected };
          },
        ).disabled(!selected.length || state === "scanning" || workspaceRemovalInProgress()),
      );
  }

  private groupCards(groups: ReadonlyMap<WorkspaceReviewGroup, SpaceMeasurement[]>): NativeElement {
    const t = theme();
    return h_flex()
      .role("tab_list")
      .accessibility_label("Workspace groups")
      .px(16)
      .py(12)
      .gap(8)
      .border_b(1)
      .border_color(themeColor(t.border))
      .children(
        WORKSPACE_REVIEW_GROUPS.map((group) => this.groupCard(group, groups.get(group) ?? [], t)),
      );
  }

  private groupCard(
    group: WorkspaceReviewGroup,
    rows: SpaceMeasurement[],
    t: ReturnType<typeof theme>,
  ): NativeElement {
    const selectedCount = rows.filter((row) => this.selected.has(workspaceIdentity(row))).length;
    const active = this.group === group;
    const accent = group === "local-files" ? t.working : t.foreground;
    return this.button(
      `${ids.WORKSPACE_SPACE__REVIEW_GROUP_ID_PREFIX}${group}`,
      `${GROUP_LABELS[group]}, ${rows.length}`,
      () => {
        this.group = group;
      },
    )
      .role("tab")
      .aria_selected(active)
      .flex_1()
      .min_w(0)
      .h(56)
      .px(12)
      .rounded(10)
      .border(active ? 2 : 1)
      .border_color(themeColor(active ? accent : t.border))
      .on_key_down((event, cx) => this.moveGroupFocus(event.key, cx))
      .child(this.groupCardContent(group, rows.length, selectedCount, accent));
  }

  private moveGroupFocus(key: string, cx: Context): void {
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

  private groupCardContent(
    group: WorkspaceReviewGroup,
    total: number,
    selected: number,
    accent: string,
  ): NativeElement {
    return v_flex()
      .w_full()
      .min_w(0)
      .child(
        h_flex()
          .justify_between()
          .gap(4)
          .child(
            div().min_w(0).truncate().text_color(themeColor(accent)).child(GROUP_LABELS[group]),
          )
          .child(div().font_semibold().child(String(total))),
      )
      .when(selected > 0, (card) =>
        card.child(
          div().text_size(11).text_color(themeColor(theme().muted)).child(`${selected} selected`),
        ),
      );
  }

  private toolbar(): NativeElement {
    const t = theme();
    const order = { activity: "name", name: "size", size: "activity" } as const;
    return v_flex()
      .border_b(1)
      .border_color(themeColor(t.border))
      .px(16)
      .py(10)
      .gap(6)
      .child(
        h_flex()
          .w_full()
          .max_w(448)
          .h(32)
          .px(10)
          .gap(10)
          .items_center()
          .rounded(8)
          .border_1()
          .border_color(themeColor(t.border))
          .bg(themeColor(t.background))
          .child(
            svg(PRODUCT_ASSET__SEARCH_TAB_DROPDOWN_SVG).size(14).text_color(themeColor(t.muted)),
          )
          .child(
            this.search
              ? Input.new(this.search)
                  .id(ids.WORKSPACE_SPACE__REVIEW_SEARCH_ID)
                  .role("search_input")
                  .accessibility_label(SEARCH_LABEL)
                  .flex_1()
                  .min_w(0)
              : div().flex_1(),
          )
          .child(
            this.iconButton(
              ids.WORKSPACE_SPACE__REVIEW_FILTERS_ID,
              "Filters and sorting",
              PRODUCT_ASSET__SLIDERS_HORIZONTAL_SVG,
              () => {
                this.filtersOpen = !this.filtersOpen;
              },
            ),
          ),
      )
      .when(this.filtersOpen, (el) => el.child(this.filters(order[this.sort])));
  }

  private filters(nextSort: typeof this.sort): NativeElement {
    const options = [...new Set(workspaceSpaceScan.snapshot.workspaces.map((row) => row.on))];
    const sortText = { activity: "Oldest activity", name: "Name", size: "Largest size" };
    return v_flex()
      .gap(6)
      .child(
        h_flex()
          .gap(8)
          .items_center()
          .child(div().child("Sort"))
          .child(
            this.button(
              ids.WORKSPACE_SPACE__REVIEW_SORT_ID,
              `Sort by ${sortText[nextSort]}`,
              () => {
                this.sort = nextSort;
              },
            )
              .px(8)
              .py(4)
              .child(sortText[this.sort]),
          ),
      )
      .when(options.length > 1, (el) =>
        el.child(
          h_flex()
            .gap(8)
            .items_center()
            .flex_wrap()
            .child(div().child("Host"))
            .children(
              options.map((host) =>
                this.button(
                  `${ids.WORKSPACE_SPACE__REVIEW_HOST_FILTER_ID_PREFIX}${JSON.stringify(host)}`,
                  host ?? "Local",
                  () => {
                    if (!this.hosts.delete(host)) this.hosts.add(host);
                    this.deselectHiddenRows();
                  },
                )
                  .role("check_box")
                  .checked(this.hosts.has(host))
                  .px(8)
                  .py(4)
                  .child(host ?? "Local"),
              ),
            ),
        ),
      );
  }

  private selectAll(rows: readonly SpaceMeasurement[]): NativeElement {
    const selected = rows.filter((row) => this.selected.has(workspaceIdentity(row))).length;
    const allSelected = rows.length > 0 && selected === rows.length;
    const label = selected ? `${selected} of ${rows.length} selected` : `Select all ${rows.length}`;
    return h_flex()
      .h(40)
      .flex_none()
      .px(16)
      .gap(10)
      .items_center()
      .text_size(12)
      .border_b(1)
      .border_color(themeColor(theme().border))
      .child(
        Checkbox.new(ids.WORKSPACE_SPACE__REVIEW_SELECT_ALL_ID)
          .role("check_box")
          .tab_index(0)
          .accessibility_label(label)
          .checked(allSelected)
          .indeterminate(selected > 0 && !allSelected)
          .disabled(rows.length === 0)
          .on_click((_event, cx) => {
            for (const row of rows) {
              const id = workspaceIdentity(row);
              if (selected) this.selected.delete(id);
              else this.selected.add(id);
            }
            cx.notify();
          }),
      )
      .child(div().child(label));
  }

  private row(row: SpaceMeasurement): NativeElement {
    const t = theme();
    const id = workspaceIdentity(row);
    const open = this.expanded.has(id);
    const group = workspaceReviewGroup(row);
    const location = spaces().find(
      (space) => space.folder === row.path && space.machine === row.on,
    );
    return v_flex()
      .border_b(1)
      .border_color(themeColor(t.border))
      .child(this.rowHeader(row, id, group, open, t))
      .when(open, (el) => el.child(this.rowDetails(row, id, location, t.muted)));
  }

  private rowHeader(
    row: SpaceMeasurement,
    id: string,
    group: WorkspaceReviewGroup,
    open: boolean,
    t: ReturnType<typeof theme>,
  ): NativeElement {
    return h_flex()
      .min_h(52)
      .px(16)
      .gap(10)
      .items_center()
      .when(group !== "cannot-delete", (el) => el.child(this.rowSelection(row, id)))
      .child(this.rowName(row, id, open, t.muted))
      .when(row.sizeBytes !== null, (el) =>
        el.child(
          div()
            .text_color(themeColor(t.muted))
            .child(formatSpaceSize(row.sizeBytes ?? 0)),
        ),
      )
      .when(group !== "cannot-delete", (el) => el.child(this.rowDelete(row, id)));
  }

  private rowSelection(row: SpaceMeasurement, id: string): NativeElement {
    return Checkbox.new(`${ids.WORKSPACE_SPACE__REVIEW_SELECT_ID_PREFIX}${id}`)
      .role("check_box")
      .tab_index(0)
      .accessibility_label(`Select ${row.name}`)
      .checked(this.selected.has(id))
      .on_click((_event, cx) => {
        if (!this.selected.delete(id)) this.selected.add(id);
        cx.notify();
      });
  }

  private rowName(row: SpaceMeasurement, id: string, open: boolean, muted: string): NativeElement {
    const metadata = [row.repo.name, row.branch, row.on].filter(Boolean).join(" · ");
    return this.button(
      `${ids.WORKSPACE_SPACE__WORKSPACE_ROW_ID_PREFIX}${id}`,
      `${open ? "Collapse" : "Expand"} ${row.name}`,
      () => {
        if (!this.expanded.delete(id)) this.expanded.add(id);
      },
    )
      .flex_1()
      .min_w(0)
      .px(6)
      .py(6)
      .child(
        v_flex()
          .min_w(0)
          .child(div().truncate().font_medium().child(row.name))
          .child(div().truncate().text_size(12).text_color(themeColor(muted)).child(metadata)),
      );
  }

  private rowDelete(row: SpaceMeasurement, id: string): NativeElement {
    return this.iconButton(
      `${ids.WORKSPACE_SPACE__DELETE_BUTTON_ID_PREFIX}${id}`,
      `Delete ${row.name}`,
      PRODUCT_ASSET__TRASH_SVG,
      () => {
        this.selected = new Set([id]);
        this.step = { kind: "confirm", rows: [row] };
      },
    ).disabled(workspaceRemovalInProgress() || workspaceSpaceScan.snapshot.state === "scanning");
  }

  private rowDetails(
    row: SpaceMeasurement,
    id: string,
    location: ReturnType<typeof spaces>[number] | undefined,
    muted: string,
  ): NativeElement {
    return v_flex()
      .px(16)
      .pb(10)
      .gap(4)
      .text_size(12)
      .child(div().child(row.path))
      .children(this.evidence(row).map((line) => div().text_color(themeColor(muted)).child(line)))
      .when(Boolean(location), (detail) =>
        detail.child(
          this.button(
            `${ids.WORKSPACE_SPACE__GO_TO_BUTTON_ID_PREFIX}${id}`,
            "Go to workspace",
            () => {
              if (!location) return;
              this.close();
              run(HERDR__COMMAND_ID.spaceSelect, { id: location.id });
            },
          )
            .px(6)
            .py(4)
            .child("Go to workspace"),
        ),
      );
  }

  private evidence(row: SpaceMeasurement): string[] {
    return [...this.workspaceEvidence(row), ...this.fileEvidence(row), ...this.commitEvidence(row)];
  }

  private workspaceEvidence(row: SpaceMeasurement): string[] {
    const messages: string[] = [];
    if (row.main) messages.push("Main worktree is protected.");
    if (row.unavailable) messages.push("Git workspace unavailable.");
    if (row.active || row.agentCount || row.terminalCount)
      messages.push("This workspace is in use.");
    if (!row.main && !row.unavailable && row.changedFiles === null)
      messages.push("Git status could not be verified.");
    return messages;
  }

  private fileEvidence(row: SpaceMeasurement): string[] {
    return [
      ...(row.changedFiles?.length
        ? [`${row.changedFiles.length} changed files`, ...row.changedFiles]
        : []),
      ...(row.ignoredPaths.length
        ? [`${row.ignoredPaths.length} ignored paths`, ...row.ignoredPaths]
        : []),
    ];
  }

  private commitEvidence(row: SpaceMeasurement): string[] {
    const messages: string[] = [];
    if (row.unpublishedCommits === null && !row.main && !row.unavailable)
      messages.push("Commit publication could not be verified.");
    if (row.unpublishedCommits) messages.push(`${row.unpublishedCommits} unpublished commits`);
    return messages;
  }

  private deleteButton(id: string, label: string, activate: (cx: Context) => void) {
    return this.button(id, label, activate).px(16).py(9).bg(destructiveColor()).child(label);
  }

  private removal(step: Exclude<Step, { kind: "review" }>): NativeElement {
    if (step.kind === "run") return this.removalResult(step);
    return this.removalConfirmation(step);
  }

  private removalResult(step: Extract<Step, { kind: "run" }>): NativeElement {
    return v_flex()
      .flex_1()
      .min_h(0)
      .p(16)
      .gap(12)
      .child(div().child(step.result ?? "Deleting workspaces…"))
      .when(step.result !== null, (el) =>
        el.child(
          this.button(ids.WORKSPACE_SPACE__CANCEL_DELETE_BUTTON_ID, "Done", () => {
            this.step = { kind: "review" };
          })
            .px(10)
            .py(6)
            .child("Done"),
        ),
      );
  }

  private removalConfirmation(step: Extract<Step, { kind: "confirm" }>): NativeElement {
    return v_flex()
      .flex_1()
      .min_h(0)
      .p(16)
      .gap(12)
      .child(
        div().child(
          `Review ${workspaceCount(step.rows.length)} before deleting. Local files in these folders will be lost if deletion succeeds.`,
        ),
      )
      .child(
        v_flex()
          .id(ids.WORKSPACE_SPACE__DELETE_PROMPT_ID)
          .flex_1()
          .min_h(0)
          .overflow_y_scrollbar()
          .gap(12)
          .children(
            step.rows.map((row) =>
              v_flex()
                .child(div().font_semibold().child(row.name))
                .child(div().child(row.path))
                .children(this.evidence(row).map((line) => div().child(line))),
            ),
          ),
      )
      .child(
        h_flex()
          .justify_end()
          .gap(8)
          .child(
            this.button(ids.WORKSPACE_SPACE__CANCEL_DELETE_BUTTON_ID, "Back", () => {
              this.step = { kind: "review" };
            })
              .px(10)
              .py(6)
              .child("Back"),
          )
          .child(
            this.deleteButton(
              ids.WORKSPACE_SPACE__CONFIRM_DELETE_BUTTON_ID,
              `Delete ${workspaceCount(step.rows.length)}`,
              (cx) => this.startRemoval(step, cx),
            ),
          ),
      );
  }

  private startRemoval(step: Extract<Step, { kind: "confirm" }>, cx: Context): void {
    this.step = { kind: "run", result: null };
    cx.spawn((jobCx) => this.removeWorkspaces(step, jobCx), { owner: null });
  }

  private async removeWorkspaces(
    step: Extract<Step, { kind: "confirm" }>,
    cx: Context,
  ): Promise<void> {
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

  private removalSummary(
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

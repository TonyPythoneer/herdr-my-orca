import {
  WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_CANCEL_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_IMPORT_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_OPEN_FOLDER_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_REPOSITORY_ID_PREFIX,
} from "../../../config/definitions/ui-ids/workspace-settings-ids";
import { KEYBOARD__ESCAPE_KEY } from "../../../config/system-settings/keyboard";
import {
  WORKSPACE_SETTINGS__ADD_PROJECT_FORM_PADDING_PX,
  WORKSPACE_SETTINGS__OPTION_DISABLED_OPACITY,
} from "../../../config/ui-settings/workspace-settings-layout";
import { Button, v_flex } from "gpui-base";
import { div, type Color, type Context, type FocusHandle, type NativeElement } from "gpui-kit";
import type { ProjectFolderReview } from "../../../stores/workspace/options";

type ProjectReviewTheme = {
  popover: Color;
  foreground: Color;
  muted: Color;
  hover: Color;
  accent: Color;
  accent_foreground: Color;
  selected: Color;
};

type ProjectFolderReviewViewProps = {
  review: ProjectFolderReview;
  focusHandle: FocusHandle;
  selectedPaths: ReadonlySet<string>;
  theme: ProjectReviewTheme;
  onCancel(): void;
  onOpenFolder(folder: string, host: string | null): void;
  onImport(folders: string[], host: string | null): void;
  onToggleRepository(path: string, cx: Context): void;
};

type ReviewRowsProps = Pick<
  ProjectFolderReviewViewProps,
  "review" | "selectedPaths" | "theme" | "onToggleRepository"
>;

type ReviewActionsProps = Pick<
  ProjectFolderReviewViewProps,
  "review" | "selectedPaths" | "theme" | "onCancel" | "onOpenFolder" | "onImport"
> & { selectedCount: number };

function repositoryRow(
  repository: ProjectFolderReview["repositories"][number],
  selected: boolean,
  { theme, onToggleRepository }: Pick<ReviewRowsProps, "theme" | "onToggleRepository">,
): NativeElement {
  return Button.new(
    `${WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_REPOSITORY_ID_PREFIX}${encodeURIComponent(JSON.stringify(repository.path))}`,
  )
    .flex()
    .min_h(38)
    .px(8)
    .gap(8)
    .items_center()
    .rounded(6)
    .role("check_box")
    .checked(selected)
    .accessibility_label(`Select ${repository.name} at ${repository.path}`)
    .cursor_pointer()
    .when(selected, (el) => el.bg(theme.selected))
    .hover((style) => style.bg(theme.hover))
    .on_click((_event, cx) => onToggleRepository(repository.path, cx))
    .child(
      div()
        .w(14)
        .flex_none()
        .child(selected ? "✓" : ""),
    )
    .child(
      v_flex()
        .flex_1()
        .min_w(0)
        .child(div().truncate().child(repository.name))
        .child(div().text_size(10).text_color(theme.muted).truncate().child(repository.path)),
    );
}

function repositoryList({ review, selectedPaths, theme, onToggleRepository }: ReviewRowsProps) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 4,
        flex: 1,
        minHeight: 0,
        overflowY: "auto",
      }}
    >
      {review.repositories.map((repository) =>
        repositoryRow(repository, selectedPaths.has(repository.path), {
          theme,
          onToggleRepository,
        }),
      )}
      {review.repositories.length === 0 ? (
        <p style={{ fontSize: 12, color: theme.muted, padding: 8 }}>
          No Git repositories found. Open this folder as a folder project?
        </p>
      ) : null}
    </div>
  );
}

function cancelButton({
  theme,
  onCancel,
}: Pick<ProjectFolderReviewViewProps, "theme" | "onCancel">) {
  return Button.new(WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_CANCEL_ID)
    .role("button")
    .accessibility_label("Cancel")
    .h(32)
    .px(12)
    .flex()
    .items_center()
    .rounded(6)
    .text_size(13)
    .text_color(theme.muted)
    .cursor_pointer()
    .hover((style) => style.bg(theme.hover))
    .on_click(onCancel)
    .child("Cancel");
}

function openFolderButton({
  review,
  theme,
  onOpenFolder,
}: Pick<ProjectFolderReviewViewProps, "review" | "theme" | "onOpenFolder">) {
  return Button.new(WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_OPEN_FOLDER_ID)
    .role("button")
    .accessibility_label("Open selected folder as a folder project")
    .h(32)
    .px(12)
    .flex()
    .items_center()
    .rounded(6)
    .text_size(13)
    .text_color(theme.muted)
    .cursor_pointer()
    .hover((style) => style.bg(theme.hover))
    .on_click(() => onOpenFolder(review.folder, review.host))
    .child("Open as Folder");
}

function importButton({
  review,
  selectedPaths,
  theme,
  onImport,
  selectedCount,
}: Pick<ReviewActionsProps, "review" | "selectedPaths" | "theme" | "onImport" | "selectedCount">) {
  return Button.new(WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_IMPORT_ID)
    .role("button")
    .accessibility_label(`Import ${selectedCount} selected repositories separately`)
    .h(32)
    .px(12)
    .flex()
    .items_center()
    .rounded(6)
    .bg(theme.accent)
    .text_size(13)
    .text_color(theme.accent_foreground)
    .disabled(selectedCount === 0)
    .when(selectedCount === 0, (el) => el.opacity(WORKSPACE_SETTINGS__OPTION_DISABLED_OPACITY))
    .when(selectedCount > 0, (el) =>
      el.cursor_pointer().on_click(() => {
        const folders = review.repositories
          .filter((repository) => selectedPaths.has(repository.path))
          .map((repository) => repository.path);
        onImport(folders, review.host);
      }),
    )
    .child(`Import separately${selectedCount ? ` (${selectedCount})` : ""}`);
}

function reviewActions(props: ReviewActionsProps) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "row",
        gap: 8,
        justifyContent: "flex-end",
        alignItems: "center",
      }}
    >
      {cancelButton(props)}
      {openFolderButton(props)}
      {importButton(props)}
    </div>
  );
}

export function projectFolderReviewView({
  review,
  focusHandle,
  selectedPaths,
  theme,
  onCancel,
  onOpenFolder,
  onImport,
  onToggleRepository,
}: ProjectFolderReviewViewProps): NativeElement {
  const selectedCount = review.repositories.filter((repository) =>
    selectedPaths.has(repository.path),
  ).length;

  return v_flex()
    .id(WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_ID)
    .role("dialog")
    .accessibility_label("Import repositories from folder")
    .track_focus(focusHandle)
    .size_full()
    .p(WORKSPACE_SETTINGS__ADD_PROJECT_FORM_PADDING_PX)
    .gap(10)
    .bg(theme.popover)
    .text_color(theme.foreground)
    .on_key_down((event, cx) => {
      if (event.key !== KEYBOARD__ESCAPE_KEY) return;
      onCancel();
      cx.stop_propagation();
    })
    .child(div().text_size(16).font_semibold().child("Import repositories from folder"))
    .child(
      div()
        .text_size(11)
        .text_color(theme.muted)
        .truncate()
        .child(`Found ${review.repositories.length} repositories in ${review.folder}`),
    )
    .child(repositoryList({ review, selectedPaths, theme, onToggleRepository }))
    .when(review.truncated, (el) =>
      el.child(
        div()
          .text_size(11)
          .text_color(theme.muted)
          .child("The scan reached its safety limit. The list may be incomplete."),
      ),
    )
    .child(
      reviewActions({
        review,
        selectedPaths,
        selectedCount,
        theme,
        onCancel,
        onOpenFolder,
        onImport,
      }),
    );
}

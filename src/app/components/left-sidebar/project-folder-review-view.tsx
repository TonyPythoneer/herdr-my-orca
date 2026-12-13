import {
  WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_CANCEL_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_IMPORT_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_OPEN_FOLDER_ID,
  WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_REPOSITORY_ID_PREFIX,
} from "@/settings/definitions/ui-ids/workspace-settings-ids";
import { KEYBOARD__ESCAPE_KEY } from "@/settings/system-settings/keyboard";
import {
  WORKSPACE_SETTINGS__ADD_PROJECT_FORM_PADDING_PX,
  WORKSPACE_SETTINGS__OPTION_DISABLED_OPACITY,
} from "@/settings/ui-settings/workspace-settings-layout";
import type { Color, Context, FocusHandle, NativeElement } from "gpui-kit";
import type { ProjectFolderReview } from "@/app/stores/workspace/options";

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
  {
    theme,
    onToggleRepository,
    minHeightPx = 38,
    markWidthPx = 14,
  }: Pick<ReviewRowsProps, "theme" | "onToggleRepository"> & {
    minHeightPx?: number;
    markWidthPx?: number;
  },
): NativeElement {
  return (
    <Button
      id={`${WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_REPOSITORY_ID_PREFIX}${encodeURIComponent(JSON.stringify(repository.path))}`}
      flex
      min_h={minHeightPx}
      px={8}
      gap={8}
      items_center
      rounded={6}
      role="check_box"
      checked={selected}
      accessibility_label={`Select ${repository.name} at ${repository.path}`}
      cursor_pointer
      bg={selected ? theme.selected : undefined}
      hover={(style) => style.bg(theme.hover)}
      on_click={(_event, cx) => onToggleRepository(repository.path, cx)}
    >
      <div w={markWidthPx} flex_none>
        {selected ? "✓" : ""}
      </div>
      <v_flex flex_1 min_w={0}>
        <div truncate>{repository.name}</div>
        <div text_size={10} text_color={theme.muted} truncate>
          {repository.path}
        </div>
      </v_flex>
    </Button>
  );
}

function repositoryList({ review, selectedPaths, theme, onToggleRepository }: ReviewRowsProps) {
  return (
    <v_flex gap={4} flex_1 min_h={0} overflow_y_scroll>
      {review.repositories.map((repository) =>
        repositoryRow(repository, selectedPaths.has(repository.path), {
          theme,
          onToggleRepository,
        }),
      )}
      {review.repositories.length === 0 ? (
        <div p={8} text_size={12} text_color={theme.muted} role="paragraph">
          No Git repositories found. Open this folder as a folder project?
        </div>
      ) : null}
    </v_flex>
  );
}

function cancelButton({
  theme,
  onCancel,
  buttonHeightPx = 32,
}: Pick<ProjectFolderReviewViewProps, "theme" | "onCancel"> & { buttonHeightPx?: number }) {
  return (
    <Button
      id={WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_CANCEL_ID}
      role="button"
      accessibility_label="Cancel"
      h={buttonHeightPx}
      px={12}
      flex
      items_center
      rounded={6}
      text_size={13}
      text_color={theme.muted}
      cursor_pointer
      hover={(style) => style.bg(theme.hover)}
      on_click={onCancel}
    >
      Cancel
    </Button>
  );
}

function openFolderButton({
  review,
  theme,
  onOpenFolder,
  buttonHeightPx = 32,
}: Pick<ProjectFolderReviewViewProps, "review" | "theme" | "onOpenFolder"> & {
  buttonHeightPx?: number;
}) {
  return (
    <Button
      id={WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_OPEN_FOLDER_ID}
      role="button"
      accessibility_label="Open selected folder as a folder project"
      h={buttonHeightPx}
      px={12}
      flex
      items_center
      rounded={6}
      text_size={13}
      text_color={theme.muted}
      cursor_pointer
      hover={(style) => style.bg(theme.hover)}
      on_click={() => onOpenFolder(review.folder, review.host)}
    >
      Open as Folder
    </Button>
  );
}

function importButton({
  review,
  selectedPaths,
  theme,
  onImport,
  selectedCount,
  buttonHeightPx = 32,
}: Pick<ReviewActionsProps, "review" | "selectedPaths" | "theme" | "onImport" | "selectedCount"> & {
  buttonHeightPx?: number;
}) {
  return (
    <Button
      id={WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_IMPORT_ID}
      role="button"
      accessibility_label={`Import ${selectedCount} selected repositories separately`}
      h={buttonHeightPx}
      px={12}
      flex
      items_center
      rounded={6}
      bg={theme.accent}
      text_size={13}
      text_color={theme.accent_foreground}
      disabled={selectedCount === 0}
      opacity={selectedCount === 0 ? WORKSPACE_SETTINGS__OPTION_DISABLED_OPACITY : undefined}
      cursor_pointer={selectedCount > 0}
      on_click={
        selectedCount > 0
          ? () => {
              const folders = review.repositories
                .filter((repository) => selectedPaths.has(repository.path))
                .map((repository) => repository.path);
              onImport(folders, review.host);
            }
          : undefined
      }
    >
      {`Import separately${selectedCount ? ` (${selectedCount})` : ""}`}
    </Button>
  );
}

function reviewActions(props: ReviewActionsProps) {
  return (
    <h_flex gap={8} items_center justify_end>
      {cancelButton(props)}
      {openFolderButton(props)}
      {importButton(props)}
    </h_flex>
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

  return (
    <v_flex
      id={WORKSPACE_SETTINGS__ADD_PROJECT_REVIEW_ID}
      role="dialog"
      accessibility_label="Import repositories from folder"
      track_focus={focusHandle}
      size_full
      p={WORKSPACE_SETTINGS__ADD_PROJECT_FORM_PADDING_PX}
      gap={10}
      bg={theme.popover}
      text_color={theme.foreground}
      on_key_down={(event, cx) => {
        if (event.key !== KEYBOARD__ESCAPE_KEY) return;
        onCancel();
        cx.stop_propagation();
      }}
    >
      <div text_size={16} font_semibold>
        Import repositories from folder
      </div>
      <div text_size={11} text_color={theme.muted} truncate>
        {`Found ${review.repositories.length} repositories in ${review.folder}`}
      </div>
      {repositoryList({ review, selectedPaths, theme, onToggleRepository })}
      {review.truncated && (
        <div text_size={11} text_color={theme.muted}>
          The scan reached its safety limit. The list may be incomplete.
        </div>
      )}
      {reviewActions({
        review,
        selectedPaths,
        selectedCount,
        theme,
        onCancel,
        onOpenFolder,
        onImport,
      })}
    </v_flex>
  );
}

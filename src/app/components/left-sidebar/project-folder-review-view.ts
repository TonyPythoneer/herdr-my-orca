import type { Color, Context, FocusHandle } from "gpui-kit";
import type { ProjectFolderReview } from "@/app/stores/workspace/options";

export type ProjectReviewTheme = {
  popover: Color;
  foreground: Color;
  muted: Color;
  hover: Color;
  accent: Color;
  accent_foreground: Color;
  selected: Color;
};

export type ProjectFolderReviewViewProps = {
  review: ProjectFolderReview;
  focusHandle: FocusHandle;
  selectedPaths: ReadonlySet<string>;
  theme: ProjectReviewTheme;
  onCancel(): void;
  onOpenFolder(folder: string, host: string | null): void;
  onImport(folders: string[], host: string | null): void;
  onToggleRepository(path: string, cx: Context): void;
};

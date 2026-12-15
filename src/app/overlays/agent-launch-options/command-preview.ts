import type { Context } from "gpui-kit";

export type LaunchCommandPreviewInput = {
  command: string | null;
  argv: string[];
  copy: (command: string, cx: Context) => void;
  unavailable: string;
  previewError: string | undefined;
  herdrEnvEnabled: boolean;
  showOpencodeVariantNote: boolean;
  isSettingsSurface: boolean;
  isPreviewCurrent: () => boolean;
};

import { ASSET_DIR } from "@/app/components/terminal-panel/pane-status";

export const PALETTE = {
  header: "#141416",
  focusedBorder: "#ffffff24",
  border: "#ffffff0f",
  titleFocused: "#222226",
  title: "#19191c",
  titleBorder: "#ffffff0d",
  caret: "#8a8a93",
  faint: "#ffffff4d",
  soft: "#ffffffcc",
  ghost: "#ffffff14",
  chip: "#ffffff0a",
  white: "#ffffff",
  muted: "#a1a1aa",
  danger: "#ef4444",
  grip: "#ffffff66",
  agentGroupRowHover: "#4040402e",
} as const;
export const paneHeaderIcon = (name: string): string => `${ASSET_DIR}${name}--pane-header.svg`;
export const ICON = {
  workflow: paneHeaderIcon("workflow"),
  close: paneHeaderIcon("x"),
  plus: paneHeaderIcon("plus"),
};

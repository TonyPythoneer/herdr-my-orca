import type { Color } from "gpui-kit";

export type WorktreeNoticeModel = { text: string; tone: "muted" | "blocked" };

export type OpenRowItem = {
  id: string;
  branch: string;
  isMain: boolean;
  openHere: boolean;
  agoText: string | null;
  pathText: string;
  selected: boolean;
  onOpen: () => void;
};

export type SwitchRowItem = {
  id: string;
  branch: string;
  tag: string;
  tagCurrent: boolean;
  highlighted: boolean;
  disabled: boolean;
  onSwitch: (cx: unknown) => void;
};

export type WorktreeTone = Color;

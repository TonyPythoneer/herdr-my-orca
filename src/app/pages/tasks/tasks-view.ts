import type { ClickEvent, Color, Context } from "gpui-kit";
import type { TextareaModel } from "@/app/runtime/model";

export const TRANSPARENT = "#00000000";
export const NO_FIVE_HOUR_LIMIT_RUN = "Disabled: no 5h limit on this plan";
export const TURN_ON = "Turn on";
export const TURN_OFF = "Turn off";
export const WAITING = "Waiting for the task runner…";
export const NO_TASKS =
  "No tasks. New task adds a disabled template; Edit JSON writes the file directly.";

export type TaskAction = (event: ClickEvent, cx: Context) => void;

export type TaskResetRowItem = {
  id: string;
  providerLabel: string;
  windowLabel: string;
  text: string;
  hasTime: boolean;
};

export type TaskSummaryItem = {
  name: string;
  enabled: boolean;
  noFiveHourLimit: boolean;
  running: boolean;
  scheduleText: string;
  commandText: string;
  monoFamily: string;
  switchId: string;
  onToggle: TaskAction;
};

export type TaskCardItem = {
  id: string;
  borderColor: Color;
  opacity: number;
  iconPath: string;
  summary: TaskSummaryItem;
  runId: string;
  runLabel: string;
  runTooltip: string;
  runDisabled: boolean;
  onRun: TaskAction;
  deleteId: string;
  deleteLabel: string;
  deleteTooltip: string;
  onDelete: TaskAction;
  lastRunText: string;
  lastRunColor: Color;
};

export type TaskSectionModel = {
  count: string;
  error: string | null;
  waiting: boolean;
  tasks: TaskCardItem[];
};

export type TaskEditor = TextareaModel | null;

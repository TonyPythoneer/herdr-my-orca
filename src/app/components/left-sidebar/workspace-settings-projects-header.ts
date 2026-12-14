import type { Context } from "gpui-kit";
import {
  sidebarProjectsActivityState,
  sidebarProjectsAllCollapsedState,
  sidebarProjectsCountState,
  sidebarProjectsSectionCollapsedState,
} from "@/app/stores/workspace/sidebar-projects-state";
import { readOptions } from "@/app/stores/workspace/options";
import { PROJECTS_LABEL } from "@/app/components/left-sidebar/workspace-settings-model";

export type ProjectsHeaderModel = {
  activity: boolean;
  allCollapsed: boolean;
  collapsed: boolean;
  label: string;
  projectCount: number;
};

export type ProjectsHeaderHandlers = {
  hovered: boolean | undefined;
  onHover: (hovered: boolean, cx: Context) => void;
};

export function projectsHeaderModel(): ProjectsHeaderModel {
  return {
    activity: sidebarProjectsActivityState.get(),
    allCollapsed: sidebarProjectsAllCollapsedState.get(),
    collapsed: sidebarProjectsSectionCollapsedState.get(),
    label: readOptions().groupBy === "repo" ? PROJECTS_LABEL : "Workspaces",
    projectCount: sidebarProjectsCountState.get(),
  };
}

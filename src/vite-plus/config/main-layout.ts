import { fileURLToPath } from "node:url";
import * as appDef from "@/settings/definitions/app";
import * as modIds from "@/settings/definitions/mod-ids";
import * as bottomBarRegions from "@/settings/layouts/bottom-bar-regions";
import * as layoutRuntime from "@/settings/layouts/jsx-runtime";
import * as coreModRoles from "@/settings/definitions/core-mod-roles";
import * as bottomStatusBarLayout from "@/settings/ui-settings/bottom-status-bar-layout";
import * as sidebarProjectsLayout from "@/settings/ui-settings/sidebar-projects-layout";
import * as agentSidebar from "@/settings/ui-settings/agent-settings/sidebar";
import { loadLayout } from "@/vite-plus/plugins/herdr-app-framework-compiler/load-layout";
import type { LayoutConfigNode } from "@/settings/layouts/layout-schema";

const root = fileURLToPath(new URL("../../../", import.meta.url));

export const MAIN_LAYOUT_FILE_NAME = appDef.APP_PREFIX;

export const MAIN_LAYOUT = loadLayout(root, "src/app/layouts/main.herdr", {
  "@/settings/definitions/app": appDef as unknown as Record<string, unknown>,
  "@/settings/definitions/mod-ids": modIds as unknown as Record<string, unknown>,
  "@/settings/layouts/bottom-bar-regions": bottomBarRegions as unknown as Record<string, unknown>,
  "@/settings/layouts/jsx-runtime": layoutRuntime as unknown as Record<string, unknown>,
  "@/settings/definitions/core-mod-roles": coreModRoles as unknown as Record<string, unknown>,
  "@/settings/ui-settings/bottom-status-bar-layout": bottomStatusBarLayout as unknown as Record<
    string,
    unknown
  >,
  "@/settings/ui-settings/sidebar-projects-layout": sidebarProjectsLayout as unknown as Record<
    string,
    unknown
  >,
  "@/settings/ui-settings/agent-settings/sidebar": agentSidebar as unknown as Record<
    string,
    unknown
  >,
}) as LayoutConfigNode;

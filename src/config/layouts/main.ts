import { BOTTOM_STATUS_BAR__HEIGHT_PX } from "../ui-settings/bottom-status-bar-layout.js";
import {
  LEFT_SIDEBAR__DEFAULT_WIDTH_PX,
  LEFT_SIDEBAR__MAX_WIDTH_PX,
} from "../ui-settings/sidebar-projects-layout.js";
import { SIDEBAR__WIDTH_PX } from "../ui-settings/agent-settings/sidebar.js";
import { APP_PREFIX } from "../definitions/app.js";
import * as MOD_IDS from "../definitions/mod-ids.js";
import {
  BOTTOM_BAR__FILL,
  BOTTOM_BAR__LEFT_REGION,
  BOTTOM_BAR__RIGHT_REGION,
  type BottomBarSlot,
} from "./bottom-bar-regions.js";

export const MAIN_LAYOUT_FILE_NAME = APP_PREFIX;

export const MAIN_LAYOUT = {
  id: "root",
  cloned_from: {
    name: "main",
    version: "0.1.10",
  },
  type: "column",
  titlebar: "none",
  traffic_lights: [12, 8],
  background: "canvas",
  terminal_padding: [14, 12],
  preview: `layouts/${MAIN_LAYOUT_FILE_NAME}.svg`,
  theme: `${APP_PREFIX}-dark`,
  terminal_menu: MOD_IDS.MOD__CONTEXT_MENU_ID,
  children: [
    {
      id: "header-tab-bar",
      type: "block",
      size: {
        px: 32,
      },
      window_drag: true,
      content: {
        mod: MOD_IDS.MOD__HEADER_ID,
        props: {
          motion: "native",
          pinSidebarTerminal: true,
        },
      },
    },
    {
      id: "body",
      type: "row",
      floating: [
        {
          id: "floating-workspace",
          content: {
            mod: MOD_IDS.MOD__FLOATING_WORKSPACE_ID,
          },
          edge: "bottom",
          align: "end",
        },
      ],
      children: [
        {
          id: "left-area",
          type: "column",
          resizable: false,
          children: [
            {
              id: "under",
              type: "row",
              children: [
                {
                  id: "left-sidebar",
                  type: "column",
                  size: {
                    px: LEFT_SIDEBAR__DEFAULT_WIDTH_PX,
                  },

                  min: SIDEBAR__WIDTH_PX,
                  max: LEFT_SIDEBAR__MAX_WIDTH_PX,
                  background: "surface",
                  resizable: false,
                  children: [
                    {
                      id: "nav",
                      type: "column",
                      resizable: false,
                      children: [
                        {
                          id: "left-sidebar-navigation",
                          type: "block",
                          content: {
                            mod: MOD_IDS.MOD__WORKSPACE_SETTINGS_ID,
                          },
                          size: {
                            px: 86,
                          },
                        },
                        {
                          id: "left-sidebar-projects",
                          type: "block",
                          size: {
                            weight: 1,
                          },
                          content: {
                            mod: MOD_IDS.MOD__SIDEBAR_PROJECTS_ID,
                          },
                        },
                      ],
                    },
                  ],
                },
                {
                  id: "work-body",
                  type: "row",
                  children: [
                    {
                      id: "main-content",
                      type: "stack",
                      active: "terminal-page",
                      children: [
                        {
                          id: "terminal-page",
                          type: "block",
                          movable: false,
                          content: {
                            tab: "active",
                            pane: {
                              gap: 0,
                              radius: 0,
                              background: "background",
                              lone: false,
                              header: {
                                content: {
                                  mod: MOD_IDS.MOD__PANE_HEADER_ID,
                                },
                                height: 32,
                                position: "top",
                              },
                            },
                          },
                        },
                        {
                          id: "welcome-page",
                          type: "block",
                          content: {
                            mod: MOD_IDS.MOD__WELCOME_PAGE_ID,
                          },
                        },
                        {
                          id: "agent-settings-page",
                          type: "block",
                          content: {
                            mod: MOD_IDS.MOD__AGENT_SETTINGS_ID,
                          },
                        },
                        {
                          id: "model-providers-page",
                          type: "block",
                          content: {
                            mod: MOD_IDS.MOD__AGENT_SETTINGS_ID,
                            props: {
                              page: "providers",
                            },
                          },
                        },
                        {
                          id: "tasks-page",
                          type: "block",
                          content: {
                            mod: MOD_IDS.MOD__TASKS_ID,
                          },
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
        {
          id: "right-sidebar",
          type: "column",
          size: {
            px: 350,
          },
          min: 0,
          max: 900,
          background: "surface",
          children: [
            {
              id: "right-sidebar-header",
              type: "block",
              size: {
                px: 31,
              },
              content: {
                mod: MOD_IDS.MOD__RIGHT_SIDEBAR_HEADER_ID,
              },
            },
            {
              id: "right-sidebar-content",
              type: "stack",
              active: "right-sidebar-explorer",
              children: [
                {
                  id: "right-sidebar-explorer",
                  type: "block",
                  content: {
                    mod: MOD_IDS.MOD__FILES_ID,
                  },
                },
                {
                  id: "right-sidebar-agent-sessions",
                  type: "block",
                  content: {
                    mod: MOD_IDS.MOD__RIGHT_SIDEBAR_AGENTS_ID,
                  },
                },
                {
                  id: "right-sidebar-attached-worktrees",
                  type: "block",
                  content: {
                    mod: MOD_IDS.MOD__RIGHT_SIDEBAR_PLACEHOLDERS_ID,
                    props: {
                      tab: "workspaces",
                    },
                  },
                },
                {
                  id: "right-sidebar-pr-checks",
                  type: "block",
                  content: {
                    mod: MOD_IDS.MOD__RIGHT_SIDEBAR_PLACEHOLDERS_ID,
                    props: {
                      tab: "pr-checks-tab",
                    },
                  },
                },
                {
                  id: "right-sidebar-source-control",
                  type: "block",
                  content: {
                    mod: MOD_IDS.MOD__CHANGES_ID,
                  },
                },
                {
                  id: "right-sidebar-checks",
                  type: "block",
                  content: {
                    mod: MOD_IDS.MOD__RIGHT_SIDEBAR_PLACEHOLDERS_ID,
                    props: {
                      tab: "checks",
                    },
                  },
                },
                {
                  id: "right-sidebar-ports",
                  type: "block",
                  content: {
                    mod: MOD_IDS.MOD__RIGHT_SIDEBAR_PLACEHOLDERS_ID,
                    props: {
                      tab: "ports",
                    },
                  },
                },
              ],
              size: {
                weight: 1,
              },
            },
          ],
          background: "surface",
        },
      ],
    },
    {
      id: "bottom-bar",
      type: "row",
      size: {
        px: BOTTOM_STATUS_BAR__HEIGHT_PX,
      },
      gap: 0,
      resizable: false,

      children: [
        ...BOTTOM_BAR__LEFT_REGION.map(fittedSlot),
        {
          id: BOTTOM_BAR__FILL.id,
          type: "block",
          size: { weight: 1 },
          content: { mod: BOTTOM_BAR__FILL.mod },
        },
        ...[...BOTTOM_BAR__RIGHT_REGION].reverse().map(fittedSlot),
      ],
    },
  ],
} as const;

function fittedSlot(slot: BottomBarSlot) {
  return {
    id: slot.id,
    type: "block",
    size: { px: slot.px },
    content: { mod: slot.mod },
  } as const;
}

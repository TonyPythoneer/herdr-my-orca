import { APP_DEFAULT } from "../definitions/app.js";
import * as MOD_IDS from "../definitions/mod-ids.js";

export const ORCA_LAYOUT = {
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
  preview: `layouts/${APP_DEFAULT.app_prefix}.svg`,
  theme: `${APP_DEFAULT.app_prefix}-dark`,
  terminal_menu: MOD_IDS.MOD__ORCA_CONTEXT_MENU_ID,
  children: [
    {
      id: "header-tab-bar",
      type: "block",
      size: {
        px: 32,
      },
      window_drag: true,
      content: {
        mod: MOD_IDS.MOD__ORCA_HEADER_ID,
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
            mod: MOD_IDS.MOD__ORCA_FLOATING_WORKSPACE_ID,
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
                    px: 280,
                  },
                  min: 0,
                  max: 500,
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
                            mod: MOD_IDS.MOD__ORCA_WORKSPACE_SETTINGS_ID,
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
                            mod: MOD_IDS.MOD__ORCA_SIDEBAR_PROJECTS_ID,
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
                                  mod: MOD_IDS.MOD__ORCA_PANE_HEADER_ID,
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
                            mod: MOD_IDS.MOD__ORCA_WELCOME_PAGE_ID,
                          },
                        },
                        {
                          id: "agent-settings-page",
                          type: "block",
                          content: {
                            mod: MOD_IDS.MOD__ORCA_AGENT_SETTINGS_ID,
                          },
                        },
                        {
                          id: "model-providers-page",
                          type: "block",
                          content: {
                            mod: MOD_IDS.MOD__ORCA_AGENT_SETTINGS_ID,
                            props: {
                              page: "providers",
                            },
                          },
                        },
                        {
                          id: "tasks-page",
                          type: "block",
                          content: {
                            mod: MOD_IDS.MOD__ORCA_TASKS_ID,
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
          children: [
            {
              id: "right-sidebar-header",
              type: "block",
              size: {
                px: 31,
              },
              content: {
                mod: MOD_IDS.MOD__ORCA_RIGHT_SIDEBAR_HEADER_ID,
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
                    mod: MOD_IDS.MOD__ORCA_FILES_ID,
                  },
                },
                {
                  id: "right-sidebar-agent-sessions",
                  type: "block",
                  content: {
                    mod: MOD_IDS.MOD__ORCA_RIGHT_SIDEBAR_AGENTS_ID,
                  },
                },
                {
                  id: "right-sidebar-attached-worktrees",
                  type: "block",
                  content: {
                    mod: MOD_IDS.MOD__ORCA_RIGHT_SIDEBAR_PLACEHOLDERS_ID,
                    props: {
                      tab: "workspaces",
                    },
                  },
                },
                {
                  id: "right-sidebar-pr-checks",
                  type: "block",
                  content: {
                    mod: MOD_IDS.MOD__ORCA_RIGHT_SIDEBAR_PLACEHOLDERS_ID,
                    props: {
                      tab: "pr-checks-tab",
                    },
                  },
                },
                {
                  id: "right-sidebar-source-control",
                  type: "block",
                  content: {
                    mod: MOD_IDS.MOD__ORCA_CHANGES_ID,
                  },
                },
                {
                  id: "right-sidebar-checks",
                  type: "block",
                  content: {
                    mod: MOD_IDS.MOD__ORCA_RIGHT_SIDEBAR_PLACEHOLDERS_ID,
                    props: {
                      tab: "checks",
                    },
                  },
                },
                {
                  id: "right-sidebar-ports",
                  type: "block",
                  content: {
                    mod: MOD_IDS.MOD__ORCA_RIGHT_SIDEBAR_PLACEHOLDERS_ID,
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
        px: 20,
      },
      gap: 0,
      resizable: false,
      children: [
        {
          id: "bottom-navigation",
          type: "block",
          size: {
            weight: 1,
          },
          min: 121,
          content: {
            mod: MOD_IDS.MOD__ORCA_BOTTOM_NAVIGATION_ID,
          },
        },
        {
          id: "bottom-status-bar",
          type: "block",
          size: {
            weight: 12,
          },
          content: {
            mod: MOD_IDS.MOD__ORCA_BOTTOM_STATUS_BAR_ID,
          },
        },
        {
          id: "bottom-ports",
          type: "block",
          size: {
            px: 46,
          },
          content: {
            mod: MOD_IDS.MOD__ORCA_STATUS_PORTS_ID,
          },
        },
      ],
    },
  ],
} as const;

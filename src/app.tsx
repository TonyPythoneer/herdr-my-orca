import { coreModRef, isCoreRole } from "./config/definitions/core-mod-roles";
import { BOTTOM_STATUS_BAR__HEIGHT_PX } from "./config/ui-settings/bottom-status-bar-layout";
import {
  LEFT_SIDEBAR__DEFAULT_WIDTH_PX,
  LEFT_SIDEBAR__MAX_WIDTH_PX,
} from "./config/ui-settings/sidebar-projects-layout";
import { SIDEBAR__WIDTH_PX } from "./config/ui-settings/agent-settings/sidebar";
import { APP_PREFIX } from "./config/definitions/app";
import * as MOD_IDS from "./config/definitions/mod-ids";
import {
  BOTTOM_BAR__FILL,
  BOTTOM_BAR__LEFT_REGION,
  BOTTOM_BAR__RIGHT_REGION,
  type BottomBarSlot,
} from "./config/layouts/bottom-bar-regions";
import { parseLayoutConfig } from "./config/layouts/layout-schema";

export const MAIN_LAYOUT_FILE_NAME = APP_PREFIX;

export const app = parseLayoutConfig(
  <column
    id="root"
    cloned_from={{ name: "main", version: "0.1.10" }}
    titlebar="none"
    traffic_lights={[12, 8]}
    background="canvas"
    terminal_padding={[14, 12]}
    preview={`layouts/${MAIN_LAYOUT_FILE_NAME}.svg`}
    theme={`${APP_PREFIX}-dark`}
    terminal_menu={MOD_IDS.MOD__CORE_ID}
  >
    <block
      id="header-tab-bar"
      size={{ px: 32 }}
      window_drag
      content={coreModRef(MOD_IDS.MOD__HEADER_ID, {
        motion: "native",
        pinSidebarTerminal: true,
      })}
    />
    <row
      id="body"
      floating={[
        <block
          id="floating-workspace"
          content={coreModRef(MOD_IDS.MOD__FLOATING_WORKSPACE_ID)}
          edge="bottom"
          align="end"
        />,
      ]}
    >
      <column id="left-area" resizable={false}>
        <row id="under">
          <column
            id="left-sidebar"
            size={{ px: LEFT_SIDEBAR__DEFAULT_WIDTH_PX }}
            min={SIDEBAR__WIDTH_PX}
            max={LEFT_SIDEBAR__MAX_WIDTH_PX}
            background="surface"
            resizable={false}
          >
            <column id="nav" resizable={false}>
              <block
                id="left-sidebar-navigation"
                content={coreModRef(MOD_IDS.MOD__WORKSPACE_SETTINGS_ID)}
                size={{ px: 86 }}
              />
              <block
                id="left-sidebar-projects"
                size={{ weight: 1 }}
                content={coreModRef(MOD_IDS.MOD__SIDEBAR_PROJECTS_ID)}
              />
            </column>
          </column>
          <row id="work-body">
            <stack id="main-content" active="terminal-page">
              <block
                id="terminal-page"
                movable={false}
                content={{
                  tab: "active",
                  pane: {
                    gap: 0,
                    radius: 0,
                    background: "background",
                    lone: false,
                    header: {
                      content: coreModRef(MOD_IDS.MOD__PANE_HEADER_ID),
                      height: 32,
                      position: "top",
                    },
                  },
                }}
              />
              <block id="welcome-page" content={coreModRef(MOD_IDS.MOD__WELCOME_PAGE_ID)} />
              <block
                id="agent-settings-page"
                content={coreModRef(MOD_IDS.MOD__AGENT_SETTINGS_ID)}
              />
              <block
                id="model-providers-page"
                content={coreModRef(MOD_IDS.MOD__AGENT_SETTINGS_ID, { page: "providers" })}
              />
              <block id="tasks-page" content={coreModRef(MOD_IDS.MOD__TASKS_ID)} />
            </stack>
          </row>
        </row>
      </column>
      <column id="right-sidebar" size={{ px: 350 }} min={0} max={900} background="surface">
        <block
          id="right-sidebar-header"
          size={{ px: 31 }}
          content={coreModRef(MOD_IDS.MOD__RIGHT_SIDEBAR_HEADER_ID)}
        />
        <stack id="right-sidebar-content" active="right-sidebar-explorer" size={{ weight: 1 }}>
          <block id="right-sidebar-explorer" content={coreModRef(MOD_IDS.MOD__FILES_ID)} />
          <block
            id="right-sidebar-agent-sessions"
            content={coreModRef(MOD_IDS.MOD__RIGHT_SIDEBAR_AGENTS_ID)}
          />
          <block
            id="right-sidebar-attached-worktrees"
            content={coreModRef(MOD_IDS.MOD__RIGHT_SIDEBAR_PLACEHOLDERS_ID, {
              tab: "workspaces",
            })}
          />
          <block
            id="right-sidebar-pr-checks"
            content={coreModRef(MOD_IDS.MOD__RIGHT_SIDEBAR_PLACEHOLDERS_ID, {
              tab: "pr-checks-tab",
            })}
          />
          <block id="right-sidebar-source-control" content={coreModRef(MOD_IDS.MOD__CHANGES_ID)} />
          <block
            id="right-sidebar-checks"
            content={coreModRef(MOD_IDS.MOD__RIGHT_SIDEBAR_PLACEHOLDERS_ID, { tab: "checks" })}
          />
          <block
            id="right-sidebar-ports"
            content={coreModRef(MOD_IDS.MOD__RIGHT_SIDEBAR_PLACEHOLDERS_ID, { tab: "ports" })}
          />
        </stack>
      </column>
    </row>
    <row id="bottom-bar" size={{ px: BOTTOM_STATUS_BAR__HEIGHT_PX }} gap={0} resizable={false}>
      {BOTTOM_BAR__LEFT_REGION.map(fittedSlot)}
      <block
        id={BOTTOM_BAR__FILL.id}
        size={{ weight: 1 }}
        content={
          isCoreRole(BOTTOM_BAR__FILL.mod)
            ? coreModRef(BOTTOM_BAR__FILL.mod)
            : { mod: BOTTOM_BAR__FILL.mod }
        }
      />
      {[...BOTTOM_BAR__RIGHT_REGION].reverse().map(fittedSlot)}
    </row>
  </column>,
);

function fittedSlot(slot: BottomBarSlot) {
  return {
    id: slot.id,
    type: "block",
    size: { px: slot.px },
    content: isCoreRole(slot.mod) ? coreModRef(slot.mod) : { mod: slot.mod },
  } as const;
}

export const MAIN_LAYOUT = app;

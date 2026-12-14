import { APP_PREFIX } from "@/settings/definitions/app";
import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import { callsOf } from "@/test/stubs/gpui-kit";
import { AGENT_STATUS__COLORS } from "@/settings/ui-settings/agent-status-colors";
import SidebarAgentStateIcon from "@/app/components/left-sidebar/SidebarAgentStateIcon.herdr";
import SidebarStatusIcon from "@/app/components/left-sidebar/SidebarStatusIcon.herdr";

type Element = object;

const first = (element: Element, name: string): unknown[] | undefined =>
  callsOf(element).find(([call]) => call === name)?.[1];

const childOf = (element: Element): Element => first(element, "child")?.[0] as Element;

const pathOf = (element: Element): unknown => (element as { args: unknown[] }).args[0];

const fill = (element: Element): unknown => first(element, "bg")?.[0];

test("card status icons: blocked is the question icon filling the box", () => {
  const blockedIcon = SidebarStatusIcon({ status: "blocked" }) as Element;
  assert.deepEqual(first(blockedIcon, "size"), [12]);
  const icon = childOf(blockedIcon);
  assert.equal(pathOf(icon), `mods/${APP_PREFIX}/assets/message-circle-question.svg`);
  assert.deepEqual(first(icon, "text_color"), [AGENT_STATUS__COLORS.blocked]);
});

test("card status icons: working is the spinning 8px ring, one turn a second", () => {
  const icon = childOf(SidebarStatusIcon({ status: "working" }) as Element);
  assert.equal(pathOf(icon), `mods/${APP_PREFIX}/assets/agent-working-spinner.svg`);
  assert.deepEqual(first(icon, "size"), [12]);
  assert.deepEqual(first(icon, "spin"), [1000]);
  assert.deepEqual(first(icon, "text_color"), [AGENT_STATUS__COLORS.working]);
});

test("card status icons: done and idle are dots, emerald for both done and idle", () => {
  const done = childOf(SidebarStatusIcon({ status: "done" }) as Element);
  assert.deepEqual(first(done, "size"), [8]);
  assert.deepEqual(first(done, "rounded_full"), []);
  assert.equal(fill(done), AGENT_STATUS__COLORS.done);
  assert.equal(
    fill(childOf(SidebarStatusIcon({ status: "idle" }) as Element)),
    AGENT_STATUS__COLORS.done,
  );
});

test("card status icons: unknown states are a grey dot, and box size is configurable", () => {
  const unknownIcon = SidebarStatusIcon({ status: "unopened", sizePx: 16 }) as Element;
  assert.deepEqual(first(unknownIcon, "size"), [16]);
  assert.equal(fill(childOf(unknownIcon)), AGENT_STATUS__COLORS.idle);
});

test("card status icons take a custom palette, falling back to the defaults", () => {
  const custom = { blocked: "#111111", working: "#222222", done: "#333333" } as const;
  assert.deepEqual(
    first(
      childOf(SidebarStatusIcon({ status: "blocked", sizePx: 12, colors: custom }) as Element),
      "text_color",
    ),
    ["#111111"],
  );
  assert.deepEqual(
    first(
      childOf(SidebarStatusIcon({ status: "working", sizePx: 12, colors: custom }) as Element),
      "text_color",
    ),
    ["#222222"],
  );
  assert.equal(
    fill(childOf(SidebarStatusIcon({ status: "done", sizePx: 12, colors: custom }) as Element)),
    "#333333",
  );
  assert.equal(
    fill(childOf(SidebarStatusIcon({ status: "idle", sizePx: 12, colors: custom }) as Element)),
    "#333333",
  );
  assert.deepEqual(
    first(
      childOf(SidebarStatusIcon({ status: "blocked", sizePx: 12, colors: {} }) as Element),
      "text_color",
    ),
    [AGENT_STATUS__COLORS.blocked],
  );
  assert.equal(
    fill(childOf(SidebarStatusIcon({ status: "done", sizePx: 12, colors: {} }) as Element)),
    AGENT_STATUS__COLORS.done,
  );
  assert.equal(
    fill(childOf(SidebarStatusIcon({ status: "unopened", sizePx: 12, colors: null }) as Element)),
    AGENT_STATUS__COLORS.idle,
  );
  assert.deepEqual(
    first(
      childOf(SidebarStatusIcon({ status: "working", sizePx: 12, colors: null }) as Element),
      "text_color",
    ),
    [AGENT_STATUS__COLORS.working],
  );
});

test("agent row status icons: each state at the 10px agent box", () => {
  const blocked = childOf(SidebarAgentStateIcon({ status: "blocked" }) as Element);
  assert.equal(pathOf(blocked), `mods/${APP_PREFIX}/assets/message-circle-question.svg`);
  assert.deepEqual(first(blocked, "size"), [10]);

  const working = childOf(SidebarAgentStateIcon({ status: "working" }) as Element);
  assert.equal(pathOf(working), `mods/${APP_PREFIX}/assets/agent-working-spinner.svg`);
  assert.deepEqual(first(working, "size"), [6]);
  assert.deepEqual(first(working, "spin"), [1000]);

  const done = childOf(SidebarAgentStateIcon({ status: "done" }) as Element);
  assert.equal(pathOf(done), `mods/${APP_PREFIX}/assets/circle-check.svg`);
  assert.deepEqual(first(done, "size"), [10]);
  assert.deepEqual(first(done, "text_color"), [AGENT_STATUS__COLORS.done]);

  const idle = childOf(SidebarAgentStateIcon({ status: "idle" }) as Element);
  assert.deepEqual(first(idle, "size"), [6]);
  assert.equal(fill(idle), AGENT_STATUS__COLORS.idle);
});

test("agent row status icons resolve a custom or unknown state through the palette", () => {
  assert.equal(
    fill(childOf(SidebarAgentStateIcon({ status: "idle", colors: {} }) as Element)),
    AGENT_STATUS__COLORS.idle,
  );
  assert.equal(
    fill(
      childOf(
        SidebarAgentStateIcon({ status: "waiting", colors: { waiting: "#abcdef" } }) as Element,
      ),
    ),
    "#abcdef",
  );
  assert.equal(
    fill(
      childOf(SidebarAgentStateIcon({ status: "idle", colors: { idle: "#123456" } }) as Element),
    ),
    "#123456",
  );
  assert.equal(
    fill(
      childOf(SidebarAgentStateIcon({ status: "unknown", colors: { idle: "#654321" } }) as Element),
    ),
    "#654321",
  );
  assert.equal(
    pathOf(childOf(SidebarAgentStateIcon({ status: "done", colors: null }) as Element)),
    `mods/${APP_PREFIX}/assets/circle-check.svg`,
  );
  assert.equal(
    first(
      childOf(SidebarAgentStateIcon({ status: "blocked", colors: null }) as Element),
      "text_color",
    )?.[0],
    AGENT_STATUS__COLORS.blocked,
  );
  assert.equal(
    fill(childOf(SidebarAgentStateIcon({ status: "unknown", colors: null }) as Element)),
    AGENT_STATUS__COLORS.idle,
  );
});

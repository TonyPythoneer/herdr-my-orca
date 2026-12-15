import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { PROVIDER_USAGE_DETAIL_COPY as copy } from "@/app/components/footer/status-bar/provider-usage-detail";
import ProviderUsageDetail from "@/app/components/footer/status-bar/ProviderUsageDetail.herdr";
import {
  BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY,
  BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY,
  BOTTOM_STATUS_BAR__USAGE_VISIBILITY_KEY,
} from "@/settings/definitions/bottom-status-bar-state";
import {
  bucket,
  fakeCx,
  handler,
  reading,
  resetHost,
  treeOf,
  world,
} from "@/test/app/components/footer/status-bar/host";
import {
  PROVIDER_USAGE_DETAIL__DISPLAY_LEFT_ID_PREFIX,
  PROVIDER_USAGE_DETAIL__DISPLAY_USED_ID_PREFIX,
  PROVIDER_USAGE_DETAIL__CANCEL_RESET_BUTTON_ID,
  PROVIDER_USAGE_DETAIL__CONFIRM_RESET_BUTTON_ID,
  PROVIDER_USAGE_DETAIL__RESET_BUTTON_ID,
  PROVIDER_USAGE_DETAIL__SKIP_RESET_CONFIRM_ID,
} from "@/settings/definitions/ui-ids/provider-usage-detail-ids";
import { BOTTOM_STATUS_BAR__SKIP_CODEX_RESET_CONFIRM_KEY } from "@/settings/definitions/bottom-status-bar-state";
import { recordedElement } from "@/test/stubs/gpui-recording";
import { setAgentSwitches } from "@/app/stores/agent/switches";

const native = vi.hoisted(() => ({ props: {} as Record<string, unknown> }));

vi.mock("@/test/stubs/gpui-kit.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).gpuiKit(),
);
vi.mock("@/test/stubs/gpui-base.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).gpuiBase({
    Checkbox: { new: (id: string) => recordedElement("checkbox").id(id) },
  }),
);
vi.mock("@/test/stubs/herdr.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).herdr({
    props: () => native.props,
    closeOverlay: (key: string) => world.runs.push(["closeOverlay", { key }]),
    theme: () => ({ ...world.theme, popover: "#171717", accent: "#404040", background: "#ffffff" }),
  }),
);
vi.mock("@/app/stores/usage/codex-reset-journal.js", () => ({
  codexResetJournalKey: (entry: { accountId: string; cliHome: string; offerId: string }) =>
    JSON.stringify([entry.accountId, entry.cliHome, entry.offerId]),
  readCodexResetJournal: async () => [],
  updateCodexResetJournal: async (update: (entries: unknown[]) => unknown[]) => update([]),
}));

function show(provider: string): string {
  native.props = { route: "provider-detail", provider };
  return treeOf(ProviderUsageDetail({ provider }));
}

function withUsage(
  provider: string,
  used: number,
  extraUsage?: {
    unit: "currency";
    spent: number | null;
    spendLimit: number | null;
    spentPercent: number | null;
    balance: number | null;
    currencyCode: string;
  },
) {
  world.shared[BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY] = [
    reading({
      provider,
      planLabel: provider === "codex" ? "Plus" : "Pro",
      updatedAt: new Date(Date.now() - (provider === "codex" ? 20_000 : 70_000)).toISOString(),
      buckets: [
        bucket({
          id: "session-primary",
          kind: "session",
          label: "5h",
          windowMinutes: 300,
          usedPercent: used,
          resetTime: new Date(Date.now() + 76 * 60_000).toISOString(),
        }),
        bucket({
          id: "weekly-primary",
          kind: "weekly",
          windowMinutes: 10_080,
          usedPercent: 31,
          resetTime: new Date(Date.now() + 6 * 24 * 60 * 60_000).toISOString(),
        }),
      ],
      extraUsage: extraUsage ?? null,
      resetCreditCount: provider === "codex" ? 0 : null,
      resetCreditNextExpiry: null,
    }),
  ];
}

test.each(
  Object.entries({
    systemDefault: "System default",
    updatedPrefix: "Updated",
    justNow: "just now",
    minutesAgo: "m ago",
    hoursAgo: "h ago",
    notYetUpdated: "Not yet updated",
    displayUsed: "Used ⇅",
    displayLeft: "Left ⇅",
    showUsed: "Show used usage",
    showRemaining: "Show remaining usage",
    weekly: "Weekly",
    monthly: "Monthly",
    session: "Session",
    resetting: "resets in",
    resetsNow: "resets now",
    usageCredits: "Usage credits",
    credits: "Credits",
    available: "available",
    unlimited: "Unlimited",
    limit: "Limit",
    balance: "Balance",
    used: "used",
    leftPercent: "left",
    resetsAvailable: "rate-limit resets available",
    resetsAvailableOne: "rate-limit reset available",
    nextExpires: "Next expires in",
    expires: "Expires in",
    nextExpiresNow: "Next expires now",
    expiresNow: "Expires now",
    resetNow: "Reset now",
    usingReset: "Using reset…",
    resetTitle: "Reset Codex limits?",
    resetDescription:
      "This uses one Codex rate-limit reset credit for the active account and resets any eligible usage windows immediately.",
    dontAskAgain: "Don't ask again",
    cancel: "Cancel",
    refreshFailed: "Refresh failed",
    refreshCached: "Refresh failed — showing cached data",
    unavailable: "Unavailable",
    noData: "No data available",
  }),
)("provider detail copy %s matches Orca", (key, expected) => {
  assert.equal(copy[key as keyof typeof copy], expected);
});

test("renders provider identity, updated time, windows, extra spend and display toggle", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
  try {
    resetHost();
    setAgentSwitches(new Set());
    withUsage("codex", 100);
    let view = show("codex");
    assert.match(view, /Codex/);
    assert.match(view, /Updated just now/);
    assert.match(view, /System default/);
    assert.match(view, /5h/);
    assert.match(view, /Weekly/);
    assert.match(view, /1h 16m/);
    assert.match(view, /#ef4444/);
    assert.match(view, /0 rate-limit resets available/);
    withUsage("claude", 15, {
      unit: "currency",
      spent: 0,
      spendLimit: 15,
      spentPercent: 0,
      balance: 0,
      currencyCode: "AUD",
    });
    view = show("claude");
    assert.match(view, /Updated 1m ago/);
    assert.match(view, /Usage credits/);
    assert.match(view, /A\$0\.00 \/ A\$15\.00/);
    assert.match(view, /0% used/);
    assert.match(view, /Show remaining usage/);
    world.shared[BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY] = "left";
    assert.match(show("claude"), /Left ⇅/);
    assert.match(view, /menu_item/);
  } finally {
    vi.useRealTimers();
  }
});

test("renders Claude usage credits when the host has no Intl", () => {
  resetHost();
  withUsage("claude", 100, {
    unit: "currency",
    spent: 0,
    spendLimit: 15,
    spentPercent: 0,
    balance: 15,
    currencyCode: "AUD",
  });
  vi.stubGlobal("Intl", undefined);
  try {
    const view = show("claude");
    assert.match(view, /A\$0\.00 \/ A\$15\.00/);
    assert.match(view, /Balance A\$15\.00/);
  } finally {
    vi.unstubAllGlobals();
  }
});

test("usage display toggle has stable IDs and works by click and keyboard", () => {
  resetHost();
  withUsage("claude", 15);
  const displayUsedId = `${PROVIDER_USAGE_DETAIL__DISPLAY_USED_ID_PREFIX}claude`;
  const displayLeftId = `${PROVIDER_USAGE_DETAIL__DISPLAY_LEFT_ID_PREFIX}claude`;
  let notifications = 0;
  const cx = fakeCx({ notify: () => notifications++ });

  let view = show("claude");
  assert.ok(view.includes(displayUsedId));
  assert.ok(view.includes('"accessibility_label",["Show remaining usage"]'));
  handler("on_click", displayUsedId)?.({}, cx);
  assert.equal(world.shared[BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY], "left");

  view = show("claude");
  assert.ok(view.includes(displayLeftId));
  assert.ok(view.includes('"accessibility_label",["Show used usage"]'));
  handler("on_key_down", displayLeftId)?.({ key: "space" }, cx);
  assert.equal(world.shared[BOTTOM_STATUS_BAR__USAGE_DISPLAY_KEY], "used");
  assert.equal(notifications, 2);
});

test.each([
  [79, "#10b981"],
  [80, "#eab308"],
  [89, "#eab308"],
  [90, "#ef4444"],
])("colors a %i percent usage window by health", (used, color) => {
  resetHost();
  withUsage("claude", used);
  assert.ok(show("claude").includes(color));
});

test.each([
  [79, "#888888"],
  [80, "#eab308"],
  [90, "#ef4444"],
])("colors %i percent spend with spend tone", (spentPercent, color) => {
  resetHost();
  withUsage("claude", 15, {
    unit: "currency",
    spent: 8,
    spendLimit: 10,
    spentPercent,
    balance: 2,
    currencyCode: "AUD",
  });
  assert.ok(show("claude").includes(color));
});

test("renders cached refresh errors, unavailable and no data without account controls", () => {
  resetHost();
  world.shared[BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY] = [
    reading({
      provider: "claude",
      status: "error",
      stale: true,
      statusLabel: "Refresh failed",
      label: "Raw provider error",
      tooltip: "Raw provider error",
      buckets: [bucket({ kind: "session", windowMinutes: 300, usedPercent: 20 })],
    }),
    reading({
      provider: "codex",
      status: "unavailable",
      rowState: "unavailable",
      statusLabel: "Unavailable",
      buckets: [],
    }),
  ];
  const cached = show("claude");
  assert.match(cached, /Refresh failed — showing cached data/);
  assert.match(cached, /5h/);
  assert.match(cached, /Raw provider error/);
  assert.match(show("codex"), /Unavailable/);
  world.shared[BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY] = [
    reading({ provider: "claude", status: "ok", buckets: [] }),
  ];
  const empty = show("claude");
  assert.match(empty, /No data available/);
  assert.doesNotMatch(empty, /Add another account|Switch account|Host|WSL/);
});

test("closes the detail route when its provider is hidden or leaves the snapshot", () => {
  resetHost();
  withUsage("codex", 10);
  world.shared[BOTTOM_STATUS_BAR__USAGE_VISIBILITY_KEY] = { codex: false };
  treeOf(ProviderUsageDetail({ provider: "codex" }));
  assert.deepEqual(world.runs.at(-1), ["closeOverlay", { key: "provider-detail" }]);
  world.shared[BOTTOM_STATUS_BAR__USAGE_VISIBILITY_KEY] = {};
  world.shared[BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY] = [];
  treeOf(ProviderUsageDetail({ provider: "codex" }));
  assert.deepEqual(world.runs.at(-1), ["closeOverlay", { key: "provider-detail" }]);
});

test("Codex reset confirmation cancels safely, shows progress, and honors the skip choice", async () => {
  resetHost();
  setAgentSwitches(new Set());
  withUsage("codex", 100);
  const codex = (
    world.shared[BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY] as ReturnType<typeof reading>[]
  )[0]!;
  codex.resetCreditCount = 1;
  codex.resetCreditNextExpiry = new Date(Date.now() + 2 * 60 * 60_000).toISOString();
  let finishConsume: (() => void) | undefined;
  let consumed = 0;
  world.exec = async (_command, args) => {
    const script = args[1] ?? "";
    if (script.includes("/rate-limit-reset-credits/consume")) {
      consumed++;
      await new Promise<void>((resolve) => {
        finishConsume = resolve;
      });
      return { code: 0, stdout: '{"code":"reset"}', stderr: "" };
    }
    if (script.includes("/usage")) {
      return {
        code: 0,
        stdout: JSON.stringify({
          secondary: {
            window_minutes: 10_080,
            used_percent: 0,
            resets_at: new Date().toISOString(),
          },
          cliHome: "/codex",
          updatedAt: new Date().toISOString(),
        }),
        stderr: "",
      };
    }
    return {
      code: 0,
      stdout: JSON.stringify({
        accountId: "account-a",
        count: 1,
        offerId: "offer-a",
        cliHome: "/codex",
        nextExpiresAt: codex.resetCreditNextExpiry,
      }),
      stderr: "",
    };
  };
  const jobs: Array<(cx: ReturnType<typeof fakeCx>) => unknown> = [];
  const cx = fakeCx({ spawn: (job) => jobs.push(job) });
  show("codex");
  const open = handler("on_click", PROVIDER_USAGE_DETAIL__RESET_BUTTON_ID);
  assert.ok(open);
  open({}, cx);
  await jobs.shift()?.(cx);
  assert.ok(
    world.runs.some(
      ([command, args]) => command === "openOverlay" && args?.key === "codex-reset-confirm",
    ),
  );
  native.props = { route: "codex-reset-confirm", provider: "codex", offerId: "offer-a" };
  assert.match(treeOf(ProviderUsageDetail({ provider: "codex" })), /Reset Codex limits\?/);
  const cancel = handler("on_click", PROVIDER_USAGE_DETAIL__CANCEL_RESET_BUTTON_ID);
  assert.ok(cancel);
  cancel({}, cx);
  assert.equal(consumed, 0);

  native.props = { route: "provider-detail", provider: "codex" };
  show("codex");
  open({}, cx);
  await jobs.shift()?.(cx);
  native.props = { route: "codex-reset-confirm", provider: "codex", offerId: "offer-a" };
  treeOf(ProviderUsageDetail({ provider: "codex" }));
  const skip = handler("on_click", PROVIDER_USAGE_DETAIL__SKIP_RESET_CONFIRM_ID);
  assert.ok(skip);
  skip({}, cx);
  assert.equal(world.shared[BOTTOM_STATUS_BAR__SKIP_CODEX_RESET_CONFIRM_KEY], true);
  const confirm = handler("on_click", PROVIDER_USAGE_DETAIL__CONFIRM_RESET_BUTTON_ID);
  assert.ok(confirm);
  confirm({}, cx);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.match(treeOf(ProviderUsageDetail({ provider: "codex" })), /Using reset…/);
  assert.equal(consumed, 1);
  finishConsume?.();
  await new Promise((resolve) => setTimeout(resolve, 0));
  native.props = { route: "provider-detail", provider: "codex" };
  show("codex");
  const reopen = handler("on_click", PROVIDER_USAGE_DETAIL__RESET_BUTTON_ID);
  assert.ok(reopen);
  const overlayCount = world.runs.filter(([command]) => command === "openOverlay").length;
  reopen({}, cx);
  await jobs.shift()?.(cx);
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(consumed, 2);
  assert.equal(world.runs.filter(([command]) => command === "openOverlay").length, overlayCount);
  finishConsume?.();
  await new Promise((resolve) => setTimeout(resolve, 0));
});

test("rendering cached Codex reset credits never starts a lookup or usage refresh", async () => {
  vi.resetModules();
  const detail = await import("@/app/components/footer/status-bar/ProviderUsageDetail.herdr");
  const switches = await import("@/app/stores/agent/switches");
  resetHost();
  switches.setAgentSwitches(new Set());
  world.shared[BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY] = [
    reading({
      provider: "codex",
      buckets: [bucket({ windowMinutes: 300, usedPercent: 40 })],
      resetCreditCount: 2,
      updatedAt: "2026-12-03T12:00:00.000Z",
    }),
  ];
  let reads = 0;
  world.exec = async () => {
    reads++;
    return { code: 1, stdout: "", stderr: "offline" };
  };
  native.props = { route: "provider-detail", provider: "codex" };
  for (let render = 0; render < 3; render++) {
    assert.match(treeOf(detail.default({ provider: "codex" })), /2 rate-limit resets available/);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  assert.equal(reads, 0);
  assert.ok(!world.runs.some(([command]) => command.endsWith(".refresh")));
});

test.for([
  [40, "#10b981"],
  [85, "#eab308"],
  [95, "#ef4444"],
] as const)("detail meter at %i%% fills solid %s like Orca's health bars", ([used, color]) => {
  resetHost();
  setAgentSwitches(new Set());
  withUsage("claude", used);
  const tree = show("claude");
  assert.ok(tree.includes(`["bg",["${color}"]],["opacity",[1]]`), color);
});

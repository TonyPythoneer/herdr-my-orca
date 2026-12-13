import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  KeepAwakeController,
  type KeepAwakeDependencies,
  type KeepAwakeStatus,
} from "@/app/services/workspace/keep-awake";
import {
  KEEP_AWAKE_COPY,
  modeLabel,
  tooltipLabel,
} from "@/app/components/footer/keep-awake/keep-awake-copy";

function fake(platform = "macos") {
  let now = 0;
  let saved: string | null = null;
  let confirmedPid: number | null = 500;
  let working = false;
  const alive = new Set<number>();
  const commands: [string, string[]][] = [];
  const writes: [string, string | null][] = [];
  const statuses: KeepAwakeStatus[] = [];
  let nextPid = 900;
  const deps: KeepAwakeDependencies = {
    platform,
    read: async () => saved,
    write: async (text, base) => {
      writes.push([text, base]);
      saved = text;
    },
    appPid: async () => confirmedPid,
    working: () => working,
    now: () => now,
    publish: (status) => statuses.push(status),
    exec: async (command, args) => {
      commands.push([command, args]);
      if (command === "sh") {
        const pid = nextPid++;
        alive.add(pid);
        return { code: 0, stdout: String(pid) };
      }
      if (command === "ps")
        return {
          code: alive.has(Number(args.at(-1))) ? 0 : 1,
          stdout: alive.has(Number(args.at(-1))) ? "/usr/bin/caffeinate\n" : "",
        };
      if (command === "kill") {
        alive.delete(Number(args[0]));
        return { code: 0, stdout: "" };
      }
      return { code: 1, stdout: "" };
    },
  };
  const controller = new KeepAwakeController(deps);
  return {
    controller,
    commands,
    writes,
    statuses,
    alive,
    setNow: (value: number) => {
      now = value;
    },
    setWorking: (value: boolean) => {
      working = value;
    },
    setConfirmedPid: (value: number | null) => {
      confirmedPid = value;
    },
    setSaved: (value: string | null) => {
      saved = value;
    },
  };
}

const copyRows = [
  ["title", "Keep computer awake"],
  ["active", "Active"],
  ["inactive", "Inactive"],
  ["idle", "Idle"],
  ["off", "Off"],
  ["on", "On"],
  ["agent", "Agent"],
  ["onDescription", "Keep this computer awake continuously"],
  ["agentDescription", "Stay awake while an agent is working"],
  ["offDescription", "Allow normal system sleep behavior"],
  ["tooltipOff", "Keep computer awake: Off"],
  ["tooltipOn", "Keep computer awake: On"],
  ["tooltipAgentActive", "Keep computer awake: Active"],
  ["tooltipAgentIdle", "Keep computer awake: Idle"],
] as const;

test.for(copyRows)("keep-awake copy %s is exact", ([key, expected]) =>
  assert.equal(KEEP_AWAKE_COPY[key], expected),
);

test.each([
  ["off", false, "Off", "Keep computer awake: Off"],
  ["on", false, "On", "Keep computer awake: On"],
  ["on", true, "On", "Keep computer awake: On"],
  ["agent", false, "Agent", "Keep computer awake: Idle"],
  ["agent", true, "Agent", "Keep computer awake: Active"],
] as const)(
  "mode %s with active=%s formats trigger and tooltip",
  (mode, active, label, tooltip) => {
    assert.equal(modeLabel(mode), label);
    assert.equal(tooltipLabel({ mode, active }), tooltip);
  },
);

test("Agent mode follows working status, On persists and Off kills only its recorded caffeinate", async () => {
  const state = fake();
  await state.controller.load();
  assert.equal(state.controller.mode, "off");
  await state.controller.setMode("agent");
  assert.equal(state.commands.filter(([command]) => command === "sh").length, 0);
  state.setWorking(true);
  await state.controller.tick();
  assert.ok(
    state.commands.some(
      ([command, args]) =>
        command === "sh" &&
        args[1].includes("-w 500") &&
        args[1].includes(">/dev/null 2>&1 & echo $!"),
    ),
  );
  await Promise.all([state.controller.tick(), state.controller.tick()]);
  assert.equal(state.commands.filter(([command]) => command === "sh").length, 1);
  assert.equal(state.controller.active, true);
  await state.controller.stop();
  assert.equal(state.alive.size, 0);
  assert.deepEqual(state.statuses.at(-1), { mode: "agent", active: false });
  await state.controller.setMode("off");
  assert.equal(state.commands.filter(([command]) => command === "kill").length, 1);
  assert.equal(state.writes.at(-1)?.[0], JSON.stringify({ mode: "off" }));
  assert.deepEqual(state.statuses.at(-1), { mode: "off", active: false });
});

test("saved Agent mode loads and On survives a subsequent saved start", async () => {
  const state = fake();
  state.setSaved(JSON.stringify({ mode: "agent" }));
  await state.controller.load();
  assert.equal(state.controller.mode, "agent");
  await state.controller.setMode("on");
  const restart = fake();
  restart.setSaved(state.writes.at(-1)?.[0] ?? null);
  await restart.controller.load();
  assert.equal(restart.controller.mode, "on");
  assert.ok(restart.commands.some(([command]) => command === "sh" && command.length > 0));
});

test("crashed caffeinate retries after 30 then 60 seconds with confirmed pid binding", async () => {
  const state = fake();
  await state.controller.setMode("on");
  const firstPid = Number(state.commands.find(([command]) => command === "sh")?.[1] && "900");
  state.alive.delete(firstPid);
  state.setNow(1000);
  await state.controller.tick();
  assert.equal(state.controller.active, true);
  state.setNow(5_000);
  await state.controller.tick();
  assert.equal(state.controller.active, false);
  state.setNow(34_999);
  await state.controller.tick();
  assert.equal(state.commands.filter(([command]) => command === "sh").length, 1);
  state.setNow(35_000);
  await state.controller.tick();
  const secondPid = 901;
  state.alive.delete(secondPid);
  state.setNow(39_999);
  await state.controller.tick();
  assert.equal(state.controller.active, true);
  state.setNow(40_000);
  await state.controller.tick();
  assert.equal(state.controller.active, false);
  state.setNow(99_999);
  await state.controller.tick();
  assert.equal(state.commands.filter(([command]) => command === "sh").length, 2);
  state.setNow(100_000);
  await state.controller.tick();
  assert.equal(state.commands.filter(([command]) => command === "sh").length, 3);
});

test.concurrent.each([
  { at: 4_999, expectedProbes: 0, expectedActive: true },
  { at: 5_000, expectedProbes: 1, expectedActive: true },
])(
  "verifies caffeinate $expectedProbes times after $at ms",
  async ({ at, expectedProbes, expectedActive }) => {
    const state = fake();
    await state.controller.setMode("on");
    const probes = () => state.commands.filter(([command]) => command === "ps").length;
    const started = probes();
    state.setNow(at);
    await state.controller.tick();
    assert.equal(probes() - started, expectedProbes);
    assert.equal(state.controller.active, expectedActive);
  },
);

test("unconfirmed Herdr identity uses renewable 120-second leases; unsupported platforms hold nothing", async () => {
  const state = fake();
  state.setConfirmedPid(null);
  await state.controller.setMode("on");
  assert.ok(
    state.commands.some(([command, args]) => command === "sh" && args[1].includes("-t 120")),
  );
  state.setNow(60_000);
  await state.controller.tick();
  assert.equal(state.commands.filter(([command]) => command === "sh").length, 2);
  const linux = fake("linux");
  await linux.controller.setMode("on");
  assert.equal(linux.controller.mode, "on");
  assert.equal(linux.controller.active, false);
  assert.equal(linux.commands.length, 0);
});

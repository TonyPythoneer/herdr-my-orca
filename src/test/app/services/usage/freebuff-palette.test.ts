import { describe, expect, test, vi } from "vite-plus/test";
import { freebuffShown, resolveFreebuffShown } from "@/app/services/usage/freebuff-palette";

const paletteHost = vi.hoisted(() => ({
  disabled: [] as string[],
  freebuff: true as boolean | undefined,
  execCode: 0,
  execError: false,
}));

vi.mock("@/test/stubs/herdr.ts", () => ({
  exec: async () => {
    if (paletteHost.execError) throw new Error("exec failed");
    return { code: paletteHost.execCode };
  },
}));

vi.mock("@/app/stores/agent/switches", () => ({
  readAgentSwitchState: async () => ({
    disabled: new Set(paletteHost.disabled),
    installed: null,
  }),
}));

vi.mock("@/app/stores/agent/agent-bar-cache", () => ({
  cachedAgentBar: () => ({ freebuff: paletteHost.freebuff }),
}));

describe("freebuffShown", () => {
  test.each([
    { installed: true, disabled: [], expected: true },
    { installed: true, disabled: ["freebuff"], expected: false },
    { installed: true, disabled: ["codex"], expected: true },
    { installed: false, disabled: [], expected: false },
    { installed: undefined, disabled: [], expected: false },
  ])("installed $installed disabled $disabled", ({ installed, disabled, expected }) => {
    expect(freebuffShown(installed, new Set(disabled))).toBe(expected);
  });
});

describe("resolveFreebuffShown", () => {
  test.each([
    { freebuff: true, disabled: [] as string[], execCode: 0, execError: false, expected: true },
    { freebuff: true, disabled: ["freebuff"], execCode: 0, execError: false, expected: false },
    { freebuff: false, disabled: [] as string[], execCode: 0, execError: false, expected: false },
    {
      freebuff: undefined,
      disabled: [] as string[],
      execCode: 0,
      execError: false,
      expected: true,
    },
    {
      freebuff: undefined,
      disabled: [] as string[],
      execCode: 1,
      execError: false,
      expected: false,
    },
    {
      freebuff: undefined,
      disabled: [] as string[],
      execCode: 0,
      execError: true,
      expected: false,
    },
  ])(
    "freebuff $freebuff disabled $disabled exec $execCode/$execError",
    async ({ freebuff, disabled, execCode, execError, expected }) => {
      paletteHost.freebuff = freebuff;
      paletteHost.disabled = disabled;
      paletteHost.execCode = execCode;
      paletteHost.execError = execError;
      expect(await resolveFreebuffShown()).toBe(expected);
    },
  );
});

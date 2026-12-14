import { describe, expect, test } from "vite-plus/test";
import { freebuffShown, paletteWithFreebuff } from "@/app/services/usage/freebuff-palette";
import { FREEBUFF__GO_TO_COMMAND, FREEBUFF__IMPORT_COMMAND } from "@/settings/definitions/freebuff";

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

describe("paletteWithFreebuff", () => {
  const other = { command: "orca.header--devtools" };
  test.each([
    { palette: [], shown: true, expected: [FREEBUFF__GO_TO_COMMAND, FREEBUFF__IMPORT_COMMAND] },
    {
      palette: [other],
      shown: true,
      expected: [FREEBUFF__GO_TO_COMMAND, FREEBUFF__IMPORT_COMMAND, other.command],
    },
    { palette: [other], shown: false, expected: [other.command] },
    {
      palette: [{ command: FREEBUFF__GO_TO_COMMAND }, other],
      shown: false,
      expected: [other.command],
    },
    {
      palette: [{ command: FREEBUFF__GO_TO_COMMAND }, other],
      shown: true,
      expected: [FREEBUFF__GO_TO_COMMAND, FREEBUFF__IMPORT_COMMAND, other.command],
    },
  ])("shown $shown", ({ palette, shown, expected }) => {
    expect(paletteWithFreebuff(palette, shown).map((entry) => entry.command)).toEqual(expected);
  });
});

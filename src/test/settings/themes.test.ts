import { expect, test } from "vite-plus/test";
import { APP_PREFIX } from "@/settings/definitions/app";
import { THEMES } from "@/settings/themes/index";

const dark = THEMES[`${APP_PREFIX}-dark`];
const light = THEMES[`${APP_PREFIX}-light`];

test.each([
  {
    name: `${APP_PREFIX}-dark`,
    key: "background",
    actual: dark.colors.background,
    expected: dark.background,
  },
  {
    name: `${APP_PREFIX}-light`,
    key: "selection",
    actual: light.colors.selection,
    expected: light.selection,
  },
])("$name colors.$key copies its top-level $key", ({ actual, expected }) => {
  expect(actual).toBe(expected);
});

import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";

type ContextStub = {
  read_from_clipboard?: () => string | undefined;
  write_to_clipboard?: (text: string) => void;
  open_url?: (url: string) => void;
};

const clipboardText = vi.hoisted(() => ({ value: null as string | null }));
const notifications = vi.hoisted(() => ({ values: [] as unknown[] }));
const stored = vi.hoisted(() => ({ calls: 0 }));
const imported = vi.hoisted(() => ({ texts: [] as string[], returnValue: undefined as unknown }));
const sharedValues = vi.hoisted(() => ({ values: {} as Record<string, unknown> }));

vi.mock("@/test/stubs/herdr.ts", () => ({
  notify: (message: unknown) => notifications.values.push(message),
  exec: async () => ({ code: 0, stdout: "" }),
  shared: (key: string) => sharedValues.values[key],
  setShared: (key: string, value: unknown) => {
    sharedValues.values[key] = value;
  },
}));

import {
  freebuffClipboardText,
  goToFreebuff,
  importFreebuffFromClipboard,
} from "@/app/services/usage/freebuff-import";
import { USAGE_STATS__FREEBUFF_SNIPPET } from "@/settings/definitions/usage-stats-freebuff-snippet";
import {
  USAGE_STATS__FREEBUFF_KEY,
  USAGE_STATS__FREEBUFF_USAGE_URL,
} from "@/settings/definitions/usage-stats-storage";

vi.mock("@/app/apis/system/usage-stats-scan.js", () => ({
  readUsageCache: async () => {
    stored.calls++;
    return {
      cache: { version: 1, files: {} },
      text: null,
      freebuff: { version: 1, agent: "freebuff", exportedAt: 0, importSig: "", rows: [] },
      freebuffText: null,
    };
  },
  importFreebuffText: async (_previous: unknown, text: string) => {
    imported.texts.push(text);
    return imported.returnValue ?? _previous;
  },
}));

function dayRow(daysAgo: number, tokens: number) {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  date.setHours(0, 0, 0, 0);
  const label = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  return [Math.floor(date.getTime() / 3_600_000), "freebuff", `freebuff-${label}`, 0, 0, 0, tokens];
}

const validText = JSON.stringify({
  version: 1,
  agent: "freebuff",
  exportedAt: Date.now(),
  rows: [dayRow(1, 200), dayRow(0, 100)],
});

test.each([
  ["undefined clipboard", undefined, null],
  ["empty clipboard", "", null],
  ["plain text clipboard", "hello", null],
  ["bad json clipboard", "not json", null],
  [
    "wrong agent clipboard",
    JSON.stringify({ version: 1, agent: "other", rows: [dayRow(0, 1)] }),
    null,
  ],
  ["no usable rows", JSON.stringify({ version: 1, agent: "freebuff", rows: [] }), null],
  ["valid export", validText, validText],
  ["valid export with surrounding whitespace", `  ${validText}\n`, validText],
] as const)("freebuffClipboardText rejects %s", (_case, value, expected) => {
  assert.equal(freebuffClipboardText(value), expected);
});

test.each([
  [
    "go to freebuff copies the script and opens the usage page",
    () => {
      const copied: string[] = [];
      const opened: string[] = [];
      const cx: ContextStub = {
        write_to_clipboard: (text) => copied.push(text),
        open_url: (url) => opened.push(url),
      };
      notifications.values = [];
      goToFreebuff(cx);
      assert.deepEqual(copied, [USAGE_STATS__FREEBUFF_SNIPPET]);
      assert.deepEqual(opened, [USAGE_STATS__FREEBUFF_USAGE_URL]);
      assert.match(
        String(notifications.values[0] && JSON.stringify(notifications.values[0])),
        /Freebuff export script copied/,
      );
    },
  ],
  [
    "import from clipboard writes valid clipboard data to the inbox",
    async () => {
      notifications.values = [];
      imported.texts = [];
      stored.calls = 0;
      await importFreebuffFromClipboard({
        read_from_clipboard: () => `  ${validText}\n`,
      });
      assert.equal(stored.calls, 1);
      assert.deepEqual(imported.texts, [validText]);
      assert.match(JSON.stringify(notifications.values[0]), /Freebuff usage imported/);
      assert.match(JSON.stringify(notifications.values[0]), /2 days/);
    },
  ],
  [
    "import from clipboard ignores clipboard data that is not a Freebuff export",
    async () => {
      notifications.values = [];
      imported.texts = [];
      stored.calls = 0;
      await importFreebuffFromClipboard({ read_from_clipboard: () => "not json" });
      assert.equal(stored.calls, 0);
      assert.deepEqual(imported.texts, []);
      assert.match(JSON.stringify(notifications.values[0]), /No Freebuff usage in clipboard/);
    },
  ],
])("%s", async (_case, run) => {
  await run();
});

test("import from clipboard publishes the imported ledger to shared state", async () => {
  sharedValues.values = {};
  const ledgerText = JSON.stringify({
    version: 1,
    agent: "freebuff",
    exportedAt: 1,
    importSig: "manual-1",
    rows: [dayRow(0, 100)],
  });
  imported.returnValue = {
    cache: { version: 1, files: {} },
    text: null,
    freebuff: { version: 1, agent: "freebuff", exportedAt: 1, importSig: "manual-1", rows: [] },
    freebuffText: ledgerText,
  };
  try {
    await importFreebuffFromClipboard({ read_from_clipboard: () => validText });
    assert.equal(sharedValues.values[USAGE_STATS__FREEBUFF_KEY], ledgerText);
  } finally {
    imported.returnValue = undefined;
  }
});

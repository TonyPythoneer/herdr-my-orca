import assert from "node:assert/strict";
import { test, vi } from "vite-plus/test";
import { scanSessionHistory } from "../../../../src/services/agent-sessions/omp-session-history.js";

const host = vi.hoisted(() => ({ exec: vi.fn() }));
vi.mock("herdr", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, exec: host.exec };
});

test("scans and parses the latest OMP session records", async () => {
  const path = "/sessions/one.jsonl";
  host.exec.mockResolvedValueOnce({ stdout: `${path}\n` }).mockResolvedValueOnce({
    stdout: [
      { type: "session", id: "session-1", cwd: "/repo" },
      { type: "session_info", name: "Named session" },
      { type: "message", message: { role: "assistant", content: "Ready", model: "model-1" } },
    ]
      .map((record) => JSON.stringify(record))
      .join("\n"),
  });

  assert.deepEqual(await scanSessionHistory(), [
    {
      id: "session-1",
      path,
      cwd: "/repo",
      title: "Named session",
      model: "model-1",
      updatedAt: null,
      preview: { role: "assistant", text: "Ready" },
    },
  ]);
  assert.equal(host.exec.mock.calls.length, 2);
});

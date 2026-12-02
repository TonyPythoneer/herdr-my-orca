import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, vi } from "vite-plus/test";
import { scanSessionHistory } from "../../../../src/services/agent-sessions/omp-session-history.js";

const host = vi.hoisted(() => ({ exec: vi.fn() }));
vi.mock("herdr", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, exec: host.exec };
});

test("scans and parses the latest OMP session records", async () => {
  const path = "/sessions/one.jsonl";
  host.exec
    .mockReset()
    .mockResolvedValueOnce({ code: 0, stdout: `${path}\0version\0` })
    .mockResolvedValueOnce({
      code: 0,
      stdout: [
        { type: "session", id: "session-1", cwd: "/repo" },
        { type: "session_info", name: "Named session" },
        { type: "message", message: { role: "assistant", content: "Ready", model: "model-1" } },
      ]
        .map((record) => JSON.stringify(record))
        .join("\n"),
    });

  assert.deepEqual(await scanSessionHistory(new Map()), [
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

test("unchanged OMP history takes one host call and updates changed and removed sessions", async () => {
  const root = mkdtempSync(join(tmpdir(), "orca-omp-history-"));
  try {
    const folder = join(root, "sessions", "project");
    mkdirSync(folder, { recursive: true });
    const paths = Array.from({ length: 12 }, (_, index) => join(folder, `${index}.jsonl`));
    for (const path of paths) writeFileSync(path, '{"type":"session_info","name":"Initial"}\n');
    host.exec.mockReset().mockImplementation(async (program: string, args: string[]) => ({
      code: 0,
      stdout: execFileSync(program, args, {
        encoding: "utf8",
        env: { ...process.env, OMP_CODING_AGENT_DIR: root },
      }),
    }));
    const cache = new Map();
    assert.equal((await scanSessionHistory(cache)).length, 12);
    assert.equal(host.exec.mock.calls.length, 13);

    host.exec.mockClear();
    assert.equal((await scanSessionHistory(cache)).length, 12);
    assert.equal(host.exec.mock.calls.length, 1);

    host.exec.mockClear();
    writeFileSync(paths[0], '{"type":"session_info","name":"Changed title"}\n');
    unlinkSync(paths[1]);
    const refreshed = await scanSessionHistory(cache);
    assert.equal(refreshed.length, 11);
    assert.equal(refreshed.find((session) => session.path === paths[0])?.title, "Changed title");
    assert.equal(cache.has(paths[1]), false);
    assert.equal(host.exec.mock.calls.length, 2);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

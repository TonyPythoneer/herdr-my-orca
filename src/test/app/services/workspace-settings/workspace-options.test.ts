import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import { PROJECTS__NESTED_REPO_SCAN_MAX_REPOS_COUNT } from "@/settings/system-settings/projects-policy";
import {
  addProjectOnHost,
  hostChoicesOf,
  openWorkspaceForProjectFolder,
  parseProjectFolderReview,
  readProjectChoices,
  rememberProjectFolder,
  rememberProjectFolders,
  readSavedProjectFolders,
  scanProjectFolder,
  toggledVisibleHosts,
  workspaceHostChoices,
  workspaceMachineCount,
} from "@/app/stores/workspace/options";
import { PROJECTS__CATALOG_SHARED_KEY } from "@/settings/system-settings/projects-policy";

const store = vi.hoisted(() => new Map<string, string>());
const sharedValues = vi.hoisted(() => new Map<string, unknown>());
const actions = vi.hoisted(() => [] as unknown[][]);
const inventory = vi.hoisted(() => ({
  spaces: [] as Array<{ folder?: string | null; machine?: string | null }>,
  machines: [] as Array<{ name?: string | null }>,
  exec: null as
    | null
    | ((
        command: string,
        args: string[],
        options?: { cwd?: string; on?: string | null },
      ) => { code: number; stdout?: string; stderr?: string }),
}));

vi.mock("@/test/stubs/herdr.ts", () => ({
  appHome: () => "/home",
  readTextFile: async () => null,
  machines: () => inventory.machines,
  exec: (command: string, args: string[] = [], options?: { cwd?: string; on?: string | null }) =>
    Promise.resolve(
      inventory.exec?.(command, args, options) ?? { code: 0, stdout: "", stderr: "" },
    ),
  run: (...args: unknown[]) => actions.push(args),
  setShared: (key: string, value: unknown) => sharedValues.set(key, value),
  shared: (key: string) => sharedValues.get(key),
  spaces: () => inventory.spaces,
  window: () => ({ platform: "macos" }),
}));
vi.stubGlobal("localStorage", {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => void store.set(key, value),
});

beforeEach(() => {
  store.clear();
  sharedValues.clear();
  sharedValues.set(PROJECTS__CATALOG_SHARED_KEY, []);
  actions.length = 0;
  inventory.spaces = [];
  inventory.machines = [];
  inventory.exec = null;
});

test("project folder review preserves its validated payload", () => {
  const review = {
    folder: "/git",
    host: null,
    repositories: [{ path: "/git/orca", name: "orca", depth: 1 }],
    truncated: true,
  };

  assert.deepEqual(parseProjectFolderReview(review), review);
});

test.each([
  { name: "non-object value", value: null },
  { name: "missing folder", value: { host: null, repositories: [], truncated: false } },
  { name: "empty folder", value: { folder: "", host: null, repositories: [], truncated: false } },
  { name: "invalid host", value: { folder: "/git", host: 1, repositories: [], truncated: false } },
  {
    name: "repository without a path",
    value: {
      folder: "/git",
      host: null,
      repositories: [{ path: "", name: "orca", depth: 1 }],
      truncated: false,
    },
  },
  {
    name: "repository with invalid depth",
    value: {
      folder: "/git",
      host: null,
      repositories: [{ path: "/git/orca", name: "orca", depth: -1 }],
      truncated: false,
    },
  },
])("rejects invalid project folder review: $name", ({ value }) => {
  assert.equal(parseProjectFolderReview(value), null);
});

test("project choices come from the git cache and skip entries without a repo", () => {
  store.set(
    "git.cache.v2",
    JSON.stringify({ a: { repo: "r1", name: "One" }, b: { repo: "r2" }, c: null, d: {} }),
  );
  assert.deepEqual(readProjectChoices(), [
    { id: "r1", label: "One" },
    { id: "r2", label: "r2" },
  ]);
});

test("unreadable git cache gives no choices", () => {
  store.set("git.cache.v2", "{");
  assert.deepEqual(readProjectChoices(), []);
});

test("a folder is remembered once even when the legacy saved list is corrupt", () => {
  rememberProjectFolder("/a");
  rememberProjectFolder("/a");
  assert.deepEqual(readSavedProjectFolders(), ["/a"]);
  store.set("projects.saved.v1", "nope");
  rememberProjectFolder("/b");
  assert.deepEqual(readSavedProjectFolders(), ["/a", "/b"]);
});

test("multiple project folders are remembered once in selection order", () => {
  rememberProjectFolders(["/a", "/b", "/a"]);
  rememberProjectFolders(["/b", "/c"]);
  assert.deepEqual(readSavedProjectFolders(), ["/a", "/b", "/c"]);
});

test("opening a workspace from a project folder remembers it before creating the space", () => {
  openWorkspaceForProjectFolder("/project");
  assert.deepEqual(readSavedProjectFolders(), ["/project"]);
  assert.deepEqual(actions, [["space.new", { folder: "/project" }]]);
});

test("scans a non-Git base folder and finds repositories without following generated folders", async () => {
  const directories = new Map([
    [
      "/git",
      [
        { name: "orca", dir: true },
        { name: "tooling", dir: true },
        { name: "linked-outside", dir: true, link: true },
        { name: "node_modules", dir: true },
        { name: ".cache", dir: true },
      ],
    ],
    ["/git/tooling", [{ name: "nested", dir: true }]],
    ["/git/tooling/nested", []],
  ]);
  const repositories = new Map([
    ["/git/orca", "/git/orca"],
    ["/git/tooling/nested", "/git/tooling/nested"],
  ]);
  const listed: string[] = [];
  inventory.exec = (command, args, options) => {
    if (command === "git") {
      const root = repositories.get(options?.cwd ?? "");
      return root
        ? { code: 0, stdout: `${root}\n` }
        : { code: 128, stdout: "", stderr: "not a git repository" };
    }
    if (command === "sh") {
      const folder = args[3] ?? "";
      listed.push(folder);
      const entries = directories.get(folder) ?? [];
      return {
        code: 0,
        stdout: `${entries
          .map((entry) => {
            let kind = "f";
            if (entry.dir) kind = entry.link ? "L" : "d";
            else if (entry.link) kind = "l";
            return `${kind}\0${entry.name}\0`;
          })
          .join("")}end\0`,
      };
    }
    return { code: 1, stdout: "", stderr: "unexpected command" };
  };

  assert.deepEqual(await scanProjectFolder("/git", null), {
    selectedPathKind: "non_git_folder",
    repositories: [
      { path: "/git/orca", name: "orca", depth: 1 },
      { path: "/git/tooling/nested", name: "nested", depth: 2 },
    ],
    truncated: false,
  });
  assert.deepEqual(listed, ["/git", "/git/tooling"]);
});

test("a selected Git repository resolves to its repo root and needs no nested scan", async () => {
  const commands: string[] = [];
  inventory.exec = (command, args, options) => {
    commands.push(command);
    if (command === "git" && options?.cwd === "/git/orca/src")
      return { code: 0, stdout: "/git/orca\n" };
    return { code: 1, stdout: "", stderr: "unexpected command" };
  };

  assert.deepEqual(await scanProjectFolder("/git/orca/src", null), {
    selectedPathKind: "git_repo",
    repository: { path: "/git/orca", name: "orca", depth: 0 },
  });
  assert.deepEqual(commands, ["git"]);
});

test.each([
  {
    repoCount: PROJECTS__NESTED_REPO_SCAN_MAX_REPOS_COUNT,
    expectedCount: PROJECTS__NESTED_REPO_SCAN_MAX_REPOS_COUNT,
    truncated: false,
  },
  {
    repoCount: PROJECTS__NESTED_REPO_SCAN_MAX_REPOS_COUNT + 1,
    expectedCount: PROJECTS__NESTED_REPO_SCAN_MAX_REPOS_COUNT,
    truncated: true,
  },
])("reports nested repository limits for $repoCount candidates", async (row) => {
  const candidates = Array.from({ length: row.repoCount }, (_, index) => ({
    name: `repo-${String(index).padStart(3, "0")}`,
    dir: true,
  }));
  const probed: string[] = [];
  inventory.exec = (command, args, options) => {
    if (command === "git") {
      const path = options?.cwd ?? "";
      probed.push(path);
      return path === "/git"
        ? { code: 128, stdout: "", stderr: "not a git repository" }
        : { code: 0, stdout: `${path}\n` };
    }
    if (command === "sh")
      return {
        code: 0,
        stdout: `${candidates.map(({ name }) => `d\0${name}\0`).join("")}end\0`,
      };
    return { code: 1, stdout: "", stderr: "unexpected command" };
  };

  const scan = await scanProjectFolder("/git", null);
  assert.equal(scan.selectedPathKind, "non_git_folder");
  if (scan.selectedPathKind !== "non_git_folder") return;
  assert.equal(scan.repositories.length, row.expectedCount);
  assert.equal(scan.truncated, row.truncated);
  assert.equal(probed.length, row.expectedCount + 1);
});

test("clone destinations preserve Windows path separators on a remote host", async () => {
  const execs: unknown[][] = [];
  inventory.exec = (command, args, options) => {
    execs.push([command, args, options]);
    return { code: 0, stdout: "", stderr: "" };
  };

  assert.equal(
    await addProjectOnHost(
      {
        action: "clone",
        parent: "C:\\work\\",
        name: "",
        url: "https://github.com/example/repo.git",
      },
      "windows-host",
    ),
    "",
  );
  assert.deepEqual(execs, [
    [
      "git",
      ["clone", "--", "https://github.com/example/repo.git", "C:\\work\\repo"],
      { on: "windows-host" },
    ],
  ]);
  assert.deepEqual(actions, [["space.new", { folder: "C:\\work\\repo", machine: "windows-host" }]]);
});

test("scans remote Windows folders with Windows path separators", async () => {
  inventory.exec = (command, args, options) => {
    if (command === "git")
      return options?.cwd === "C:\\git\\orca"
        ? { code: 0, stdout: "C:\\git\\orca\r\n" }
        : { code: 128, stdout: "", stderr: "not a git repository" };
    if (command === "sh") throw new Error("cannot start sh: program not found");
    if (command === "powershell")
      return { code: 0, stdout: '[[{"name":"orca","dir":true,"link":false}]]' };
    return { code: 1, stdout: "", stderr: "unexpected command" };
  };

  assert.deepEqual(await scanProjectFolder("C:\\git", "windows-host"), {
    selectedPathKind: "non_git_folder",
    repositories: [{ path: "C:\\git\\orca", name: "orca", depth: 1 }],
    truncated: false,
  });
});

test("host choices merge workspace and machine hosts with this computer first seen", () => {
  assert.deepEqual(
    hostChoicesOf([{ machine: null }, { machine: "m1" }], [{ name: "m1" }, { name: "m2" }]),
    [
      { id: null, label: "This computer" },
      { id: "m1", label: "m1" },
      { id: "m2", label: "m2" },
    ],
  );
});

test("workspace host discovery reads the host inventory through the service", () => {
  inventory.spaces = [{ machine: null }, { machine: "remote" }];
  inventory.machines = [{ name: "remote" }, { name: "other" }];
  assert.deepEqual(workspaceHostChoices(), [
    { id: null, label: "This computer" },
    { id: "remote", label: "remote" },
    { id: "other", label: "other" },
  ]);
  assert.equal(workspaceMachineCount(), 2);
});

test("selecting a host narrows to it and adding the last other host restores All hosts", () => {
  const all = [null, "m1"];
  assert.deepEqual(toggledVisibleHosts("m1", all, null), { visibleWorkspaceHostIds: ["m1"] });
  assert.deepEqual(toggledVisibleHosts("m1", all, [null]), { visibleWorkspaceHostIds: null });
  assert.equal(toggledVisibleHosts(null, all, [null]), null);
});

test("machine entries without a name fold into this computer", () => {
  assert.deepEqual(hostChoicesOf([], [{}, { name: null }]), [{ id: null, label: "This computer" }]);
});

test("a null git cache payload leaves no project choices", () => {
  store.set("git.cache.v2", "null");
  assert.deepEqual(readProjectChoices(), []);
  assert.deepEqual(readSavedProjectFolders(), []);
});

test.each([[null], [5], ["review"], [[]]])(
  "a project folder review that is not an object is rejected: %s",
  (value) => {
    assert.equal(parseProjectFolderReview(value), null);
  },
);

test("scanning rejects a relative or empty folder", async () => {
  await assert.rejects(scanProjectFolder("", null), /absolute folder path/);
  await assert.rejects(scanProjectFolder("relative/dir", null), /absolute folder path/);
});

test("adding a project validates the parent, the URL and the folder name", async () => {
  const request = (patch: Record<string, string>) =>
    ({ action: "create", parent: "/projects", name: "new", url: "", ...patch }) as never;
  assert.equal(
    await addProjectOnHost(request({ parent: "" }), null),
    "Enter an absolute folder path on the selected host.",
  );
  assert.equal(
    await addProjectOnHost(
      request({ action: "clone", parent: "relative", url: "https://x/y" }),
      "m1",
    ),
    "Enter an absolute folder path on the selected host.",
  );
  assert.equal(
    await addProjectOnHost(request({ action: "clone", url: "https://" }), null),
    "Enter a Git URL with a repository name.",
  );
  assert.equal(
    await addProjectOnHost(request({ name: "../escape" }), null),
    "Enter a single folder name.",
  );
  assert.equal(
    await addProjectOnHost(request({ name: ".." }), null),
    "Enter a single folder name.",
  );
});

test("a failed project command reports its stderr or the command name", async () => {
  inventory.exec = () => ({ code: 1, stdout: "", stderr: "permission denied\n" });
  assert.equal(
    await addProjectOnHost({ action: "create", parent: "/p", name: "n", url: "" } as never, null),
    "permission denied",
  );
  inventory.exec = () => ({ code: 1, stdout: "", stderr: "" });
  assert.equal(
    await addProjectOnHost(
      { action: "clone", parent: "/p", name: "", url: "https://x/y" } as never,
      null,
    ),
    "git failed.",
  );
});

test("a windowed parent path joins with one separator", async () => {
  const commands: string[][] = [];
  inventory.exec = (command, args) => {
    commands.push([command, ...args]);
    return { code: 0 };
  };
  assert.equal(
    await addProjectOnHost(
      { action: "create", parent: "C:\\projects\\", name: "new", url: "" } as never,
      "m1",
    ),
    "",
  );
  assert.ok(commands.some((args) => args.includes("C:\\projects\\new")));
});

test("an unreadable selected folder is reported", async () => {
  inventory.exec = (command, args) => {
    if (command === "git") return { code: 128, stdout: "", stderr: "not a repo" };
    if (command === "sh") return { code: 1, stdout: "", stderr: "denied" };
    return { code: 1, stdout: "", stderr: "" };
  };
  await assert.rejects(scanProjectFolder("/denied", null));
});

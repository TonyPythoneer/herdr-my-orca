import assert from "node:assert/strict";
import { afterEach, test, vi } from "vite-plus/test";
import { setAgentSwitches } from "@/app/stores/agent/switches";
import { checkCliUpdate, updateCli, type CliAgent } from "@/app/services/system/cli-updates";
import { resetHost, world } from "@/test/app/components/footer/status-bar/host";

let platform: "linux" | "macos" | "windows" = "macos";

vi.mock("@/test/stubs/herdr.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).herdr({
    window: () => ({ platform }),
  }),
);

const sources: Array<[CliAgent, string]> = [
  ["claude", "https://downloads.claude.ai/claude-code-releases/latest"],
  ["codex", "https://api.github.com/repos/openai/codex/releases/latest"],
  ["grok", "https://registry.npmjs.org/%40xai-official%2Fgrok/latest"],
  ["opencode", "https://registry.npmjs.org/opencode-ai/latest"],
  ["opencode2", "https://registry.npmjs.org/%40opencode%2Fcli/latest"],
  ["omp", "https://registry.npmjs.org/%40oh-my-pi%2Fpi-coding-agent/latest"],
  ["copilot", "https://registry.npmjs.org/%40github%2Fcopilot/latest"],
  ["kimi", "https://registry.npmjs.org/%40moonshot-ai%2Fkimi-code/latest"],
  ["cursor", "https://cdn.agentclientprotocol.com/registry/v1/latest/registry.json"],
  ["hermes", "https://api.github.com/repos/NousResearch/hermes-agent/releases/latest"],
  ["goose", "https://api.github.com/repos/aaif-goose/goose/releases/latest"],
  ["aug", "https://registry.npmjs.org/%40augmentcode%2Fauggie/latest"],
  ["kilo", "https://registry.npmjs.org/%40kilocode%2Fcli/latest"],
  ["mimo-code", "https://registry.npmjs.org/%40mimo-ai%2Fcli/latest"],
  ["qwen-code", "https://registry.npmjs.org/%40qwen-code%2Fqwen-code/latest"],
  ["devin", "https://cdn.agentclientprotocol.com/registry/v1/latest/registry.json"],
  ["codebuddy", "https://registry.npmjs.org/%40tencent-ai%2Fcodebuddy-code/latest"],
  [
    "antigravity",
    "https://antigravity-cli-auto-updater-974169037036.us-central1.run.app/manifests/darwin_arm64.json",
  ],
];

const executable = (agent: CliAgent) =>
  agent === "antigravity"
    ? "agy"
    : agent === "qwen-code"
      ? "qwen"
      : agent === "aug"
        ? "auggie"
        : agent;

function fakeHost(
  agent: CliAgent,
  version = "1.0.0",
  realPath = `/usr/local/bin/${executable(agent)}`,
  latest = "2.0.0",
) {
  const urls: string[] = [];
  const windows = /^[A-Z]:/.test(realPath);
  platform = windows ? "windows" : "macos";
  const program = `/login-shell/bin/${executable(agent)}`;
  const commands: Array<[string, string[]]> = [];
  world.exec = async (command, args) => {
    if (command === "where.exe") return { code: 0, stdout: realPath, stderr: "" };
    if (command === realPath && windows) {
      commands.push([executable(agent), args]);
      if (args[0] === "--version") return { code: 0, stdout: version, stderr: "" };
    }
    if (command === "/bin/sh") return { code: 0, stdout: "/bin/zsh", stderr: "" };
    if (command === "/bin/zsh" && args[1]?.includes("command -v"))
      return { code: 0, stdout: `${program}\n`, stderr: "" };
    if (command === "realpath" && args[0] === program)
      return { code: 0, stdout: realPath.startsWith("/") ? realPath : program, stderr: "" };
    if (command === "uname") return { code: 0, stdout: "arm64", stderr: "" };
    if (command === "/bin/zsh" && args[3] === program) {
      commands.push([executable(agent), args.slice(4)]);
      if (args[4] === "--version") return { code: 0, stdout: version, stderr: "" };
    }
    if (command === "curl") {
      urls.push(args.at(-1) ?? "");
      if (args.at(-1)?.includes("registry.json")) {
        return {
          code: 0,
          stdout: JSON.stringify({
            agents: [
              { id: "cursor", version: `${latest}-build` },
              { id: "devin", version: latest },
            ],
          }),
          stderr: "",
        };
      }
      if (args.at(-1)?.includes("api.github.com"))
        return {
          code: 0,
          stdout: JSON.stringify({
            tag_name: agent === "codex" ? `rust-v${latest}` : `v${latest}`,
          }),
          stderr: "",
        };
      if (args.at(-1)?.endsWith(".json"))
        return { code: 0, stdout: JSON.stringify({ version: latest }), stderr: "" };
      return {
        code: 0,
        stdout: args.at(-1)?.includes("claude-code-releases")
          ? latest
          : JSON.stringify({ version: latest }),
        stderr: "",
      };
    }
    return { code: 0, stdout: "", stderr: "" };
  };
  return { urls, commands };
}

afterEach(() => {
  platform = "macos";
  setAgentSwitches(new Set());
  resetHost();
});

test.for(sources)("checks the Orca release source for %s", async ([agent, expectedUrl]) => {
  resetHost();
  const { urls, commands } = fakeHost(agent);
  const offer = await checkCliUpdate(agent);
  assert.deepEqual(
    offer,
    { agent, installed: "1.0.0", latest: "2.0.0" },
    JSON.stringify({ urls, commands }),
  );
  assert.deepEqual(urls, [expectedUrl]);
});

test("a switched-off Herdr agent is skipped before version, path or release lookup", async () => {
  resetHost();
  setAgentSwitches(new Set(["grok"]));
  let calls = 0;
  world.exec = async () => {
    calls++;
    return { code: 0, stdout: "", stderr: "" };
  };
  assert.equal(await checkCliUpdate("grok"), null);
  assert.equal(calls, 0);
});

test("a current CLI has no update offer", async () => {
  resetHost();
  fakeHost("grok", "2.0.0", undefined, "2.0.0");
  assert.equal(await checkCliUpdate("grok"), null);
});

test.for([
  ["hermes", "hermes update", "1.0.0"],
  ["devin", "devin update", "1.0.0"],
  ["aug", "npm install -g @augmentcode/auggie@latest", "1.0.0"],
  ["codex", "curl -fsSL https://chatgpt.com/codex/install.sh | sh", "0.125.0"],
  [
    "codex",
    "npm install -g @openai/codex@latest",
    "0.125.0",
    "C:\\Users\\me\\AppData\\Roaming\\npm\\node_modules\\@openai\\codex\\bin\\codex.js",
  ],
  ["kimi", "https://moonshotai.github.io/kimi-code/", "1.9.0"],
  ["qwen-code", "npm install -g @qwen-code/qwen-code@latest", "0.19.0"],
  [
    "kimi",
    "brew upgrade kimi-code",
    "2.1.0",
    "/opt/homebrew/Cellar/kimi-code/2.1.0/bin/kimi",
    "3.0.0",
  ],
  [
    "qwen-code",
    "brew upgrade --cask qwen-code",
    "1.0.0",
    "/opt/homebrew/Caskroom/qwen-code/1.0.0/bin/qwen",
  ],
] as Array<[CliAgent, string, string, string?, string?]>)(
  "manual-only %s updates return the command",
  async ([agent, command, version, realPath, latest = "2.0.0"]) => {
    resetHost();
    const { commands } = fakeHost(agent, version, realPath, latest);
    const offer = await checkCliUpdate(agent);
    assert.ok(offer);
    const result = await updateCli(offer);
    assert.equal(result, command);
    assert.equal(
      commands.some(([actual, args]) => actual === executable(agent) && args[0] !== "--version"),
      false,
    );
  },
);

test.for([
  ["claude", ["update"], "1.0.0"],
  ["codex", ["update"], "0.126.0"],
  ["grok", ["update"], "1.0.0"],
  ["opencode", ["upgrade"], "1.0.0"],
  ["opencode2", ["upgrade"], "1.0.0"],
  ["omp", ["update"], "1.0.0"],
  ["copilot", ["update"], "1.0.0"],
  ["kimi", ["update", "--yes"], "2.0.0", "3.0.0"],
  ["cursor", ["update"], "1.0.0"],
  ["goose", ["update"], "1.0.0"],
  ["kilo", ["upgrade"], "1.0.0"],
  ["mimo-code", ["upgrade"], "1.0.0"],
  ["qwen-code", ["update"], "1.0.0"],
  ["codebuddy", ["update"], "1.0.0"],
  ["antigravity", ["update"], "1.0.0"],
] as Array<[CliAgent, string[], string, string?]>)(
  "runs the self-update plan for %s",
  async ([agent, args, version, latest = "2.0.0"]) => {
    resetHost();
    const { commands } = fakeHost(agent, version, undefined, latest);
    const offer = await checkCliUpdate(agent);
    assert.ok(offer);
    await updateCli(offer);
    assert.ok(
      commands.some(
        ([command, actual]) => command === executable(agent) && actual.join(" ") === args.join(" "),
      ),
    );
  },
);

test("OpenCode 2.x compares against the replacement package", async () => {
  resetHost();
  const { urls } = fakeHost("opencode", "2.1.0");
  await checkCliUpdate("opencode");
  assert.deepEqual(urls, ["https://registry.npmjs.org/%40opencode%2Fcli/latest"]);
});

test("OpenCode 2 reports an update when --version prefixes its version with v", async () => {
  resetHost();
  const { urls } = fakeHost("opencode", "opencode v2.4.3", undefined, "2.4.4");
  assert.deepEqual(await checkCliUpdate("opencode"), {
    agent: "opencode",
    installed: "2.4.3",
    latest: "2.4.4",
  });
  assert.deepEqual(urls, ["https://registry.npmjs.org/%40opencode%2Fcli/latest"]);
});

test("duplicate update requests share one CLI launch", async () => {
  resetHost();
  const { commands } = fakeHost("grok");
  const offer = await checkCliUpdate("grok");
  assert.ok(offer);
  const first = updateCli(offer);
  const second = updateCli(offer);
  assert.equal(first, second);
  await Promise.all([first, second]);
  assert.equal(
    commands.filter(([command, args]) => command === "grok" && args[0] === "update").length,
    1,
  );
});

test("update failures preserve the CLI error text", async () => {
  resetHost();
  fakeHost("grok");
  const original = world.exec;
  world.exec = async (command, args) => {
    if (command === "/bin/zsh" && args[3]?.endsWith("/grok") && args[4] === "update")
      return { code: 1, stdout: "", stderr: "npm ERR! EACCES" };
    return original(command, args);
  };
  const offer = await checkCliUpdate("grok");
  assert.ok(offer);
  assert.equal(await updateCli(offer), "npm ERR! EACCES");
});

test("Claude runs the package-manager command it recommends on macOS", async () => {
  resetHost();
  let current = "2.1.326";
  const program = "/login-shell/bin/claude";
  const { urls, commands } = fakeHost(
    "claude",
    current,
    `/opt/homebrew/Caskroom/claude-code/${current}/claude`,
    "2.1.335",
  );
  const original = world.exec;
  world.exec = async (command, args) => {
    if (command === "/bin/zsh" && args[3] === "brew") {
      commands.push(["brew", args.slice(4)]);
      if (args.slice(4).join(" ") === "upgrade claude-code") {
        current = "2.1.332";
        return { code: 0, stdout: "", stderr: "" };
      }
    }
    if (command === "/bin/zsh" && args[3] === program) {
      const cliArgs = args.slice(4);
      commands.push(["claude", cliArgs]);
      if (cliArgs[0] === "--version")
        return { code: 0, stdout: `${current} (Claude Code)`, stderr: "" };
      if (cliArgs[0] === "update")
        return {
          code: 0,
          stdout:
            "Claude is managed by Homebrew.\nUpdate available: 2.1.326 → 2.1.332\nTo update, run:\n  brew upgrade claude-code\n",
          stderr: "",
        };
    }
    return original(command, args);
  };

  const offer = await checkCliUpdate("claude");
  assert.deepEqual(offer, { agent: "claude", installed: "2.1.326", latest: "2.1.335" });
  assert.deepEqual(urls, ["https://downloads.claude.ai/claude-code-releases/latest"]);
  assert.equal(await updateCli(offer), null);
  assert.ok(
    commands.some(([agent, args]) => agent === "brew" && args.join(" ") === "upgrade claude-code"),
  );
});

test("Claude runs the package-manager command it recommends on Windows", async () => {
  resetHost();
  let current = "2.1.326";
  const program = "C:\\Program Files\\Claude Code\\claude.exe";
  const { urls, commands } = fakeHost("claude", current, program, "2.1.335");
  const original = world.exec;
  world.exec = async (command, args) => {
    if (command === program) {
      commands.push(["claude", args]);
      if (args[0] === "--version")
        return { code: 0, stdout: `${current} (Claude Code)`, stderr: "" };
      if (args[0] === "update")
        return {
          code: 0,
          stdout:
            "Claude is managed by WinGet.\nUpdate available: 2.1.326 → 2.1.332\nTo update, run:\n  winget upgrade Anthropic.ClaudeCode\n",
          stderr: "",
        };
    }
    if (command === "winget") {
      commands.push(["winget", args]);
      if (args.join(" ") === "upgrade Anthropic.ClaudeCode") {
        current = "2.1.332";
        return { code: 0, stdout: "", stderr: "" };
      }
    }
    return original(command, args);
  };
  const offer = await checkCliUpdate("claude");
  assert.deepEqual(offer, { agent: "claude", installed: "2.1.326", latest: "2.1.335" });
  assert.deepEqual(urls, ["https://downloads.claude.ai/claude-code-releases/latest"]);
  assert.equal(await updateCli(offer), null);
  assert.ok(
    commands.some(
      ([agent, args]) => agent === "winget" && args.join(" ") === "upgrade Anthropic.ClaudeCode",
    ),
  );
});

test("Claude runs its recommended package-manager command on Linux", async () => {
  resetHost();
  let current = "2.1.326";
  const program = "/login-shell/bin/claude";
  const { urls, commands } = fakeHost("claude", current, "/usr/local/bin/claude", "2.1.335");
  platform = "linux";
  const original = world.exec;
  world.exec = async (command, args) => {
    if (command === "/bin/zsh" && args[3] === program) {
      const cliArgs = args.slice(4);
      commands.push(["claude", cliArgs]);
      if (cliArgs[0] === "--version")
        return { code: 0, stdout: `${current} (Claude Code)`, stderr: "" };
      if (cliArgs[0] === "update")
        return {
          code: 0,
          stdout:
            "Claude is managed by npm.\nUpdate available: 2.1.326 → 2.1.332\nTo update, run:\n  npm install -g @anthropic-ai/claude-code\n",
          stderr: "",
        };
    }
    if (command === "/bin/zsh" && args[3] === "npm") {
      commands.push(["npm", args.slice(4)]);
      current = "2.1.332";
      return { code: 0, stdout: "", stderr: "" };
    }
    return original(command, args);
  };

  const offer = await checkCliUpdate("claude");
  assert.deepEqual(offer, { agent: "claude", installed: "2.1.326", latest: "2.1.335" });
  assert.deepEqual(urls, ["https://downloads.claude.ai/claude-code-releases/latest"]);
  assert.equal(await updateCli(offer), null);
  assert.ok(
    commands.some(
      ([agent, args]) =>
        agent === "npm" && args.join(" ") === "install -g @anthropic-ai/claude-code",
    ),
  );
});

test("Claude updates only succeed when the version it advertised is installed", async () => {
  resetHost();
  let current = "2.1.326";
  const program = "/login-shell/bin/claude";
  fakeHost("claude", current, "/opt/homebrew/Caskroom/claude-code/2.1.326/claude", "2.1.335");
  const original = world.exec;
  world.exec = async (command, args) => {
    if (command === "/bin/zsh" && args[3] === program) {
      const cliArgs = args.slice(4);
      if (cliArgs[0] === "--version")
        return { code: 0, stdout: `${current} (Claude Code)`, stderr: "" };
      if (cliArgs[0] === "update")
        return {
          code: 0,
          stdout:
            "Update available: 2.1.326 → 2.1.335\nTo update, run:\n  brew upgrade claude-code\n",
          stderr: "",
        };
    }
    if (command === "/bin/zsh" && args[3] === "brew") {
      current = "2.1.332";
      return { code: 0, stdout: "", stderr: "" };
    }
    return original(command, args);
  };

  const offer = await checkCliUpdate("claude");
  assert.ok(offer);
  assert.match((await updateCli(offer)) ?? "", /did not install 2\.1\.335/);
});

test("a fish login shell runs the CLI without a placeholder argument", async () => {
  resetHost();
  const calls: string[][] = [];
  world.exec = async (command, args) => {
    if (command === "/bin/sh") return { code: 0, stdout: "/usr/bin/fish", stderr: "" };
    if (command === "/usr/bin/fish" && args[1]?.includes("command -v"))
      return { code: 0, stdout: "/opt/bin/grok\n", stderr: "" };
    if (command === "realpath") return { code: 0, stdout: "/opt/bin/grok", stderr: "" };
    if (command === "/usr/bin/fish") {
      calls.push(args);
      if (args[3] === "--version") return { code: 0, stdout: "1.0.0", stderr: "" };
      return { code: 0, stdout: "", stderr: "" };
    }
    if (command === "curl")
      return { code: 0, stdout: JSON.stringify({ version: "2.0.0" }), stderr: "" };
    return { code: 0, stdout: "", stderr: "" };
  };
  assert.deepEqual(await checkCliUpdate("grok"), {
    agent: "grok",
    installed: "1.0.0",
    latest: "2.0.0",
  });
  assert.deepEqual(calls[0].slice(0, 2), ["-lc", "exec $argv"]);
  assert.equal(calls[0][2], "/opt/bin/grok");
});

test("a CLI whose version probe fails is not offered", async () => {
  resetHost();
  const inner = world.exec;
  world.exec = async (command, args) =>
    args.includes("--version") ? { code: 1, stdout: "", stderr: "boom" } : inner(command, args);
  assert.equal(await checkCliUpdate("grok"), null);
});

test("a configured Claude channel picks that release channel", async () => {
  resetHost();
  const { urls } = fakeHost("claude");
  world.readText = async () => JSON.stringify({ autoUpdatesChannel: "stable" });
  assert.ok(await checkCliUpdate("claude"));
  assert.ok(urls[0].endsWith("/claude-code-releases/stable"));
});

test.each([
  ["an unknown channel", JSON.stringify({ autoUpdatesChannel: "beta" })],
  ["a broken settings file", "{"],
  ["a non-object settings file", "[]"],
])("Claude falls back to the latest channel for %s", async (_, settings) => {
  resetHost();
  const { urls } = fakeHost("claude");
  world.readText = async () => settings;
  assert.ok(await checkCliUpdate("claude"));
  assert.ok(urls[0].endsWith("/claude-code-releases/latest"));
});

test("an unset Windows environment variable falls back to the install default", async () => {
  resetHost();
  fakeHost("claude", "1.0.0", "C:\\bin\\claude.exe");
  const inner = world.exec;
  world.exec = async (command, args) =>
    command === "cmd.exe"
      ? { code: 0, stdout: "%PROGRAMFILES%", stderr: "" }
      : inner(command, args);
  assert.ok(await checkCliUpdate("claude"));
});

test("a Windows codex install uses the PowerShell installer", async () => {
  resetHost();
  fakeHost("codex", "0.125.0", "C:\\bin\\codex.exe");
  const offer = await checkCliUpdate("codex");
  assert.ok(offer);
  assert.equal(
    await updateCli(offer),
    'powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "irm https://chatgpt.com/codex/install.ps1 | iex"',
  );
});

test("antigravity reads a Windows manifest for the reported architecture", async () => {
  resetHost();
  const { urls } = fakeHost("antigravity", "1.0.0", "C:\\bin\\agy.exe");
  const inner = world.exec;
  world.exec = async (command, args) =>
    command === "cmd.exe" ? { code: 0, stdout: "AMD64", stderr: "" } : inner(command, args);
  assert.ok(await checkCliUpdate("antigravity"));
  assert.ok(urls[0].endsWith("/manifests/windows_amd64.json"));
});

test.each([
  ["an unknown architecture", "uname", "mips"],
  ["a failed architecture probe", "uname", ""],
])("antigravity is skipped for %s", async (_, command, stdout) => {
  resetHost();
  fakeHost("antigravity");
  const inner = world.exec;
  world.exec = async (name, args) =>
    name === command ? { code: stdout ? 0 : 1, stdout, stderr: "" } : inner(name, args);
  assert.equal(await checkCliUpdate("antigravity"), null);
});

test.each([
  ["a registry without agents", "cursor", '{"agents":{}}'],
  ["a failed registry fetch", "cursor", ""],
  ["a GitHub tag without the release prefix", "hermes", '{"tag_name":"nightly-2.0.0"}'],
  ["a GitHub payload without a tag", "hermes", "{}"],
  ["an npm payload without a version", "grok", "{}"],
])("a release lookup that cannot answer offers nothing: %s", async (_, agent, stdout) => {
  resetHost();
  fakeHost(agent as CliAgent);
  const inner = world.exec;
  world.exec = async (command, args) =>
    command === "curl" ? { code: stdout ? 0 : 1, stdout, stderr: "" } : inner(command, args);
  assert.equal(await checkCliUpdate(agent as CliAgent), null);
});

test("an update for a changed install reports a refresh instead of running", async () => {
  resetHost();
  fakeHost("grok", "1.1.0");
  assert.equal(
    await updateCli({ agent: "grok", installed: "1.0.0", latest: "2.0.0" }),
    "Installed version changed. Refresh the update list.",
  );
});

test("an update is skipped when the agent was switched off", async () => {
  resetHost();
  fakeHost("grok");
  setAgentSwitches(new Set(["grok"]));
  assert.equal(await updateCli({ agent: "grok", installed: "1.0.0", latest: "2.0.0" }), null);
});

test("an update that reports the new version is verified without a fallback", async () => {
  resetHost();
  const { commands } = fakeHost("claude", "1.0.0");
  let version = "1.0.0";
  const inner = world.exec;
  world.exec = async (command, args) => {
    const result = await inner(command, args);
    if (args.includes("--version")) return { code: 0, stdout: version, stderr: "" };
    if (args.includes("update")) version = "2.0.0";
    return result;
  };
  const offer = await checkCliUpdate("claude");
  assert.ok(offer);
  assert.equal(await updateCli(offer), null);
  assert.equal(commands.filter(([, args]) => args[0] === "update").length, 1);
});

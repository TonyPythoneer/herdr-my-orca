import { execFile } from "node:child_process";
import { homedir } from "node:os";

type Command = { name: string; file: string; args: string[]; cwd?: string; staleCwd?: boolean };

function measure(command: Command): Promise<number> {
  return new Promise((done, fail) => {
    const started = process.hrtime.bigint();
    execFile(command.file, command.args, { encoding: "utf8", cwd: command.cwd }, (error) =>
      error && !command.staleCwd
        ? fail(error)
        : done(Number(process.hrtime.bigint() - started) / 1e6),
    );
  });
}

function median(values: readonly number[]): number {
  const ordered = [...values].sort((a, b) => a - b);
  return ordered[Math.floor(ordered.length / 2)] ?? 0;
}

const COMMANDS: Command[] = [
  { name: "ps-liveness", file: "ps", args: ["-o", "comm=", "-p", String(process.pid)] },
  { name: "sh-login", file: "/bin/sh", args: ["-lc", "true"] },
  { name: "sh-login-interactive", file: "/bin/sh", args: ["-lic", "true"] },
  { name: "npm-root-g", file: "npm", args: ["root", "-g"] },
  { name: "realpath", file: "realpath", args: [homedir()] },
  {
    name: "git-rev-parse",
    file: "git",
    args: ["rev-parse", "--show-toplevel"],
    cwd: process.cwd(),
  },
  {
    name: "git-remote-get-url",
    file: "git",
    args: ["remote", "get-url", "origin"],
    cwd: process.cwd(),
  },
  {
    name: "git-upstream-get-url-missing",
    file: "git",
    args: ["remote", "get-url", "upstream"],
    cwd: process.cwd(),
    staleCwd: true,
  },
];

async function main(): Promise<void> {
  const rounds = Number(process.env.BENCH_ROUNDS ?? 9);
  const samples = new Map<string, number[]>();
  for (let round = 0; round < rounds; round++)
    for (const command of COMMANDS) {
      const elapsed = await measure(command).catch(() => Number.NaN);
      if (Number.isNaN(elapsed)) continue;
      samples.set(command.name, [...(samples.get(command.name) ?? []), elapsed]);
    }
  const rows = [...samples].map(([name, values]) => ({
    command: name,
    count: values.length,
    p50_ms: Number(median(values).toFixed(1)),
    min_ms: Number(Math.min(...values).toFixed(1)),
    max_ms: Number(Math.max(...values).toFixed(1)),
  }));
  process.stdout.write(`${JSON.stringify({ rounds, rows }, null, 2)}\n`);
}

main().catch((error: Error) => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
});

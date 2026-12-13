import { agents, appHome, exec, setShared, spaces, window } from "herdr";
import { AGENT_STATUS } from "@/settings/definitions/agent-status";
import { MOD__BOTTOM_KEEP_AWAKE_ID } from "@/settings/definitions/mod-ids";
import {
  KEEP_AWAKE__LEASE_RENEW_MS,
  KEEP_AWAKE__LEASE_SECONDS,
  KEEP_AWAKE__VERIFY_INTERVAL_MS,
  KEEP_AWAKE__MAX_RETRY_FACTOR,
  KEEP_AWAKE__RETRY_MS,
} from "@/settings/system-settings/keep-awake-policy";
import { readSettingsText, writeSettingsText } from "@/app/storage/disk/agent-settings";
import { appProcessId } from "@/app/apis/system/app-process-id";
import { projectRuntimeSnapshot, readUserProjects } from "@/app/stores/workspace/project-catalog";

export type KeepAwakeMode = "off" | "on" | "agent";
export type KeepAwakeStatus = { mode: KeepAwakeMode; active: boolean };
export const KEEP_AWAKE__MODE_FILE = `${appHome()}/keep-awake.json`;
export const KEEP_AWAKE__MODE_REQUEST_KEY = `${MOD__BOTTOM_KEEP_AWAKE_ID}.mode-request`;
export const KEEP_AWAKE__STATUS_KEY = `${MOD__BOTTOM_KEEP_AWAKE_ID}.status`;

export type KeepAwakeDependencies = {
  platform: string | null;
  read: () => Promise<string | null>;
  write: (text: string, base: string | null) => Promise<unknown>;
  appPid: () => Promise<number | null>;
  exec: (command: string, args: string[]) => Promise<{ code: number; stdout: string }>;
  working: () => boolean;
  now: () => number;
  publish: (status: KeepAwakeStatus) => void;
};

export class KeepAwakeController {
  mode: KeepAwakeMode = "off";
  active = false;
  private raw: string | null = null;
  private appPid: number | null = null;
  private caffeinatePid: number | null = null;
  private startedAt = 0;
  private verifiedAt = 0;
  private retryAt = 0;
  private failures = 0;
  private lease = false;
  private lastPublished: KeepAwakeStatus = { mode: "off", active: false };
  private ticking: Promise<void> | null = null;

  constructor(private readonly deps: KeepAwakeDependencies) {}

  async load(): Promise<void> {
    this.raw = await this.deps.read();
    try {
      const value = JSON.parse(this.raw ?? "null") as { mode?: unknown } | null;
      this.mode = value?.mode === "on" || value?.mode === "agent" ? value.mode : "off";
    } catch {}
    await this.tick();
  }

  async setMode(mode: KeepAwakeMode): Promise<void> {
    if (mode !== "off" && mode !== "on" && mode !== "agent") return;
    const next = JSON.stringify({ mode });
    await this.deps.write(next, this.raw);
    this.raw = next;
    this.mode = mode;
    await this.ticking;
    await this.tick();
  }

  tick(): Promise<void> {
    if (this.ticking) return this.ticking;
    this.ticking = this.reconcile().finally(() => {
      this.ticking = null;
    });
    return this.ticking;
  }

  private async reconcile(): Promise<void> {
    if (!this.isNeeded()) {
      await this.stopRecorded();
      this.failures = 0;
      this.retryAt = 0;
      this.publish(false);
      return;
    }
    if (await this.reconcileRecordedProcess()) return;
    if (this.deps.now() < this.retryAt) {
      this.publish(false);
      return;
    }
    await this.startCaffeinate();
  }

  private isNeeded(): boolean {
    return (
      this.deps.platform === "macos" &&
      (this.mode === "on" || (this.mode === "agent" && this.deps.working()))
    );
  }

  private async reconcileRecordedProcess(): Promise<boolean> {
    const pid = this.caffeinatePid;
    if (pid === null) return false;
    const now = this.deps.now();
    const leaseExpired = this.lease && now - this.startedAt >= KEEP_AWAKE__LEASE_RENEW_MS;
    if (leaseExpired) {
      await this.stopRecorded();
      this.publish(false);
      return false;
    }
    if (now - this.verifiedAt < KEEP_AWAKE__VERIFY_INTERVAL_MS) {
      this.publish(true);
      return true;
    }
    this.verifiedAt = now;
    if (await this.isCaffeinate(pid)) {
      this.resetRecoveredRetry();
      this.publish(true);
      return true;
    }
    this.caffeinatePid = null;
    this.active = false;
    this.scheduleRetry();
    this.publish(false);
    return true;
  }

  private resetRecoveredRetry(): void {
    if (!this.lease && this.deps.now() - this.startedAt >= KEEP_AWAKE__RETRY_MS) {
      this.failures = 0;
      this.retryAt = 0;
    }
  }

  private scheduleRetry(): void {
    this.failures++;
    this.retryAt =
      this.deps.now() +
      Math.min(
        KEEP_AWAKE__RETRY_MS * 2 ** (this.failures - 1),
        KEEP_AWAKE__RETRY_MS * KEEP_AWAKE__MAX_RETRY_FACTOR,
      );
  }

  private async startCaffeinate(): Promise<void> {
    this.appPid ??= await this.deps.appPid();
    this.lease = this.appPid === null;
    const command = this.lease
      ? `/usr/bin/caffeinate -i -s -t ${KEEP_AWAKE__LEASE_SECONDS} >/dev/null 2>&1 & echo $!`
      : `/usr/bin/caffeinate -i -s -w ${this.appPid} >/dev/null 2>&1 & echo $!`;
    try {
      const result = await this.deps.exec("sh", ["-c", command]);
      const pid = Number(result.stdout.trim());
      if (result.code !== 0 || !Number.isSafeInteger(pid) || pid <= 1)
        throw new Error("invalid pid");
      this.caffeinatePid = pid;
      this.startedAt = this.deps.now();
      this.verifiedAt = this.startedAt;
      this.publish(true);
    } catch {
      this.scheduleRetry();
      this.publish(false);
    }
  }

  async stop(): Promise<void> {
    await this.ticking;
    await this.stopRecorded();
    this.publish(false);
  }

  private async isCaffeinate(pid: number): Promise<boolean> {
    try {
      const result = await this.deps.exec("ps", ["-o", "comm=", "-p", String(pid)]);
      return result.code === 0 && result.stdout.trim().split("/").at(-1) === "caffeinate";
    } catch {
      return false;
    }
  }

  private async stopRecorded(): Promise<void> {
    const pid = this.caffeinatePid;
    this.caffeinatePid = null;
    if (pid === null || !(await this.isCaffeinate(pid))) return;
    try {
      await this.deps.exec("kill", [String(pid)]);
    } catch {}
  }

  private publish(active: boolean): void {
    this.active = active;
    if (this.lastPublished.mode === this.mode && this.lastPublished.active === active) return;
    this.lastPublished = { mode: this.mode, active };
    this.deps.publish(this.lastPublished);
  }
}

export const keepAwake = new KeepAwakeController({
  get platform() {
    return window()?.platform ?? null;
  },
  read: async () => (await readSettingsText(KEEP_AWAKE__MODE_FILE, null)) ?? null,
  write: (text, base) => writeSettingsText(KEEP_AWAKE__MODE_FILE, text, base),
  appPid: appProcessId,
  exec,
  working: () =>
    projectRuntimeSnapshot(readUserProjects(), spaces(), [], agents()).agents.some(
      (agent) => agent.status === AGENT_STATUS.working,
    ),
  now: Date.now,
  publish: (status) => setShared(KEEP_AWAKE__STATUS_KEY, status),
});

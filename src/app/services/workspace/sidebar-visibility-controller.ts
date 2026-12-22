import { HERDR__COMMAND_ID } from "@/settings/definitions/herdr-commands";
import type { AsyncContext } from "gpui-kit";
import type { HeaderProps, LayoutNode } from "@/app/models/layout";
import { SIDEBAR_ANIMATION__DURATION_MS } from "@/settings/ui-settings/sidebar-animation";
import { TAB_BAR__SIDEBAR_MIN_OPEN_PX } from "@/settings/ui-settings/header/tab-bar";
import {
  SIDEBAR_VISIBILITY__CLOCK_GUARD_MS,
  SIDEBAR_VISIBILITY__HIDE_STABILIZATION_DELAY_MS,
  SIDEBAR_VISIBILITY__LEAVE_RENDER_MS,
  SIDEBAR_VISIBILITY__MEASURE_FALLBACK_DELAY_MS,
  SIDEBAR_VISIBILITY__PIN_STABILIZATION_DELAY_MS,
  SIDEBAR_VISIBILITY__RESIZE_STABILIZATION_DELAY_MS,
  SIDEBAR_VISIBILITY__SHOW_STABILIZATION_DELAY_MS,
  SIDEBAR_VISIBILITY__STEP_MS,
} from "@/settings/ui-settings/sidebar-visibility";
import { sidebarEase } from "@/app/services/workspace/sidebar-motion";
import { layoutSidebarEase, sidebarMotionMs } from "@/app/services/workspace/sidebar-plan";

export type SidebarVisibilityConfig = {
  id: string;
  defaultOpen: number;
  measure: "measureSidebar" | "measurePanel";
  pin?: (open: number, wasHidden: boolean) => number | null;
  after?: (target: number) => void;
};

export type SidebarVisibilityEnv = {
  run: (name: string, args?: Record<string, unknown>) => unknown;
  find: (node: LayoutNode | null | undefined, id: string) => LayoutNode | null;
  layout: () => LayoutNode | undefined;
  props: () => HeaderProps | undefined;
  zoom: () => number;
  write: (path: string, text: string) => Promise<unknown>;
  pin: (px: number) => void;
  release: () => void;
};

export type MoveOptions = {
  node?: LayoutNode | null;
  open: number;
  target: number;
  before?: () => void;
  after?: () => void;
  pin?: number | null;
};

type Sample = { ms: number; px: number };

type MovePlan = { open: number; target: number; wasHidden: boolean; before?: () => void };

export type SteppedPlan = { open: number; target: number; from: number };

type SteppedMotion = SteppedPlan & {
  dur: number;
  t0: number;
  kind: string;
  samples: Sample[] | null;
};

export class SidebarVisibilityController {
  id: string;
  defaultOpen: number;
  pin: (open: number, wasHidden: boolean) => number | null;
  after: (target: number) => void;
  measure: "measureSidebar" | "measurePanel";
  busy = false;
  token = 0;
  goal: number | undefined = 0;
  openPx = 0;
  p = 1;
  active = false;
  finishing = false;
  lastPx: number | undefined = undefined;
  samples: Sample[] | null = null;
  start = 0;
  clockPx = 1;
  holdPx: number | null | undefined = undefined;
  afterMove: (() => void) | undefined = undefined;

  constructor(spec: SidebarVisibilityConfig) {
    this.id = spec.id;
    this.defaultOpen = spec.defaultOpen;
    this.pin = spec.pin ?? (() => null);
    this.after = spec.after ?? (() => {});
    this.measure = spec.measure;
  }

  open(node: LayoutNode | null | undefined): number {
    const px = node?.size?.px;
    if (!this.busy && !this.openPx && px !== undefined && px >= TAB_BAR__SIDEBAR_MIN_OPEN_PX)
      this.openPx = px;
    return this.openPx || this.defaultOpen;
  }

  toggle(cx: AsyncContext, env: SidebarVisibilityEnv): void {
    const node = env.find(env.layout(), this.id);
    this.move(cx, env, { node, open: this.open(node), target: this.nextGoal(node) });
  }

  move(
    cx: AsyncContext,
    env: SidebarVisibilityEnv,
    { node, open, target, before, after, pin }: MoveOptions,
  ): void {
    const wasHidden = Boolean(node?.hidden);
    const token = ++this.token;
    this.busy = true;
    this.goal = target;
    this.active = false;
    this.finishing = false;
    this.lastPx = undefined;
    this.afterMove = after;
    this.holdPx = pin;
    this.start = Date.now();
    this.samples = env.props()?.[this.measure] ? [] : null;
    cx.spawn((taskCx) => this.runMove(taskCx, env, token, { open, target, wasHidden, before }));
  }

  private async runMove(
    taskCx: AsyncContext,
    env: SidebarVisibilityEnv,
    moveToken: number,
    plan: MovePlan,
  ): Promise<void> {
    const { open, target, wasHidden, before } = plan;
    const token = moveToken;
    try {
      await taskCx.sleep(SIDEBAR_VISIBILITY__LEAVE_RENDER_MS);
      if (token !== this.token) return;
      if (!(await this.prepare(taskCx, env, { token, target, open, wasHidden, before }))) return;
      this.active = true;
      this.clockPx = Math.max(1, Math.round(open * target)) / env.zoom();
      taskCx.notify();
      await taskCx.sleep(SIDEBAR_VISIBILITY__CLOCK_GUARD_MS);
      if (token !== this.token || !this.busy || this.finishing) return;
      if (this.lastPx === undefined) return this.stepByTimer(taskCx, env, token, target, open);
      await taskCx.sleep(SIDEBAR_VISIBILITY__MEASURE_FALLBACK_DELAY_MS);
      if (token === this.token && this.busy && !this.finishing)
        this.size({ width: this.clockPx }, taskCx, env);
    } catch {
      this.failMove(taskCx, token);
    }
  }

  private failMove(taskCx: AsyncContext, token: number): void {
    if (token !== this.token || this.finishing) return;
    this.busy = false;
    this.active = false;
    taskCx.notify();
  }

  nextGoal(node: LayoutNode | null | undefined): number {
    if (this.busy) return 1 - (this.goal ?? 0);
    return node?.hidden ? 1 : 0;
  }

  async prepare(
    cx: AsyncContext,
    env: SidebarVisibilityEnv,
    {
      token,
      target,
      open,
      wasHidden,
      before,
    }: {
      token: number;
      target: number;
      open: number;
      wasHidden: boolean;
      before?: () => void;
    },
  ): Promise<boolean> {
    const pin = this.holdPx !== undefined ? this.holdPx : this.pin(open, wasHidden);
    if (pin != null) env.pin(pin);
    before?.();
    if (pin != null) {
      await cx.sleep(SIDEBAR_VISIBILITY__PIN_STABILIZATION_DELAY_MS);
      if (token !== this.token) return false;
    }
    if (target > 0 && env.find(env.layout(), this.id)?.hidden) {
      env.run(HERDR__COMMAND_ID.layoutResize, { id: this.id, px: 1 });
      await cx.sleep(SIDEBAR_VISIBILITY__RESIZE_STABILIZATION_DELAY_MS);
      if (token !== this.token) return false;
      env.run(HERDR__COMMAND_ID.layoutShow, { id: this.id });
      await cx.sleep(SIDEBAR_VISIBILITY__SHOW_STABILIZATION_DELAY_MS);
      if (token !== this.token) return false;
    }
    return true;
  }

  stepByTimer(
    cx: AsyncContext,
    env: SidebarVisibilityEnv,
    token: number,
    target: number,
    open: number,
  ): void {
    const to = Math.max(1, Math.round(open * target));
    const current = Math.round(env.find(env.layout(), this.id)?.size?.px ?? to);
    const from = Math.max(1, Math.min(open, current));
    const ticks = Math.max(
      1,
      Math.round(SIDEBAR_ANIMATION__DURATION_MS / SIDEBAR_VISIBILITY__STEP_MS),
    );
    cx.spawn(async (stepCx) => {
      try {
        for (let i = 1; i <= ticks; i++) {
          const k = i / ticks;
          const eased = k * k * (3 - 2 * k);
          const px = i === ticks ? to : from + (to - from) * eased;
          this.size({ width: px / env.zoom() }, stepCx, env);
          if (this.finishing) return;
          await stepCx.sleep(SIDEBAR_VISIBILITY__STEP_MS);
          if (token !== this.token) return;
        }
      } catch {
        if (token === this.token && this.busy && !this.finishing) {
          this.finishing = true;
          this.finish(stepCx, env, open);
        }
      }
    });
  }

  size(size: { width: number }, cx: AsyncContext, env: SidebarVisibilityEnv): void {
    if (!this.busy || !this.active || this.finishing) return;
    const open = this.openPx || this.defaultOpen;
    const to = Math.max(1, Math.round(open * (this.goal ?? 0)));
    const width = Math.round(size.width * env.zoom());
    const px = Math.max(1, Math.min(Math.max(open, to), width));
    this.p = px / open;
    this.emitWidth(px, env);
    if ((this.goal ?? 0) > 0 && env.find(env.layout(), this.id)?.hidden)
      env.run(HERDR__COMMAND_ID.layoutShow, { id: this.id });
    if (px !== to) return;
    this.finishing = true;
    this.finish(cx, env, open);
  }

  emitWidth(px: number, env: SidebarVisibilityEnv): void {
    if (px === this.lastPx) return;
    this.lastPx = px;
    if (this.samples) this.samples.push({ ms: Date.now() - this.start, px });
    env.run(HERDR__COMMAND_ID.layoutResize, { id: this.id, px });
  }

  finish(cx: AsyncContext, env: SidebarVisibilityEnv, open: number): void {
    const token = this.token;
    const target = this.goal ?? 0;
    const start = this.start;
    const samples = this.samples;
    cx.spawn(async (finishCx) => {
      try {
        await finishCx.sleep(SIDEBAR_VISIBILITY__LEAVE_RENDER_MS);
        if (token !== this.token) return;
        if (samples)
          env
            .write(
              `/tmp/${this.id}-native-${start}.json`,
              JSON.stringify({ target, open, samples }),
            )
            .catch(() => {});
        if (target === 0) {
          env.run(HERDR__COMMAND_ID.layoutHide, { id: this.id });
          await finishCx.sleep(SIDEBAR_VISIBILITY__HIDE_STABILIZATION_DELAY_MS);
          if (token !== this.token) return;
        }
        if (target === 0 || target === 1)
          env.run(HERDR__COMMAND_ID.layoutResize, { id: this.id, px: open });
        this.after(target);
      } catch {
      } finally {
        if (token === this.token) {
          this.busy = false;
          env.release();
          this.active = false;
          this.lastPx = undefined;
          const afterMove = this.afterMove;
          this.afterMove = undefined;
          afterMove?.();
          finishCx.notify();
        }
      }
    });
  }
  moveStepped(
    cx: AsyncContext,
    env: SidebarVisibilityEnv,
    plan: SteppedPlan,
    onFinish?: () => void,
  ): void {
    const token = ++this.token;
    this.busy = true;
    this.goal = plan.target;
    cx.spawn((taskCx) => this.runStepped(taskCx, env, token, plan, onFinish));
  }

  private async runStepped(
    cx: AsyncContext,
    env: SidebarVisibilityEnv,
    token: number,
    plan: SteppedPlan,
    onFinish?: () => void,
  ): Promise<void> {
    const { open, target } = plan;
    try {
      await cx.sleep(SIDEBAR_VISIBILITY__LEAVE_RENDER_MS);
      if (token !== this.token) return;
      if (!(await this.showWhenHidden(cx, env, token, target))) return;
      const motion = this.steppedMotionOf(env, plan);
      if (!(await this.stepThrough(cx, env, token, motion))) return;
      this.writeSteppedSamples(env, motion);
      if (target === 0) {
        env.run(HERDR__COMMAND_ID.layoutHide, { id: this.id });
        await cx.sleep(SIDEBAR_VISIBILITY__HIDE_STABILIZATION_DELAY_MS);
        if (token !== this.token) return;
        if (onFinish) env.run(HERDR__COMMAND_ID.layoutResize, { id: this.id, px: open });
      }
      if (onFinish) onFinish();
      else {
        env.run(HERDR__COMMAND_ID.layoutResize, { id: this.id, px: open });
        this.after(target);
      }
    } catch {
    } finally {
      if (token === this.token) {
        this.busy = false;
        this.goal = undefined;
        cx.notify();
      }
    }
  }

  private async showWhenHidden(
    cx: AsyncContext,
    env: SidebarVisibilityEnv,
    token: number,
    target: number,
  ): Promise<boolean> {
    if (target <= 0 || !env.find(env.layout(), this.id)?.hidden) return true;
    env.run(HERDR__COMMAND_ID.layoutResize, { id: this.id, px: 1 });
    await cx.sleep(SIDEBAR_VISIBILITY__RESIZE_STABILIZATION_DELAY_MS);
    if (token !== this.token) return false;
    env.run(HERDR__COMMAND_ID.layoutShow, { id: this.id });
    await cx.sleep(SIDEBAR_VISIBILITY__SHOW_STABILIZATION_DELAY_MS);
    return token === this.token;
  }

  private steppedMotionOf(env: SidebarVisibilityEnv, plan: SteppedPlan): SteppedMotion {
    const props = env.props();
    return {
      ...plan,
      dur: sidebarMotionMs(Math.abs(plan.target - plan.from)),
      t0: Date.now(),
      kind: props?.motion === "layout" ? "layout" : "smooth",
      samples: props?.[this.measure] ? [] : null,
    };
  }

  private writeSteppedSamples(env: SidebarVisibilityEnv, motion: SteppedMotion): void {
    if (!motion.samples) return;
    env
      .write(
        `/tmp/sidebar-motion-${motion.t0}.json`,
        JSON.stringify({
          motion: motion.kind,
          open: motion.open,
          target: motion.target,
          dur: motion.dur,
          samples: motion.samples,
        }),
      )
      .catch(() => {});
  }

  private async stepThrough(
    cx: AsyncContext,
    env: SidebarVisibilityEnv,
    token: number,
    motion: SteppedMotion,
  ): Promise<boolean> {
    const { open, target, from, dur, t0, kind, samples } = motion;
    const ease = kind === "layout" ? layoutSidebarEase : sidebarEase;
    let lastPx = -1;
    for (;;) {
      const k = Math.min(1, (Date.now() - t0) / dur);
      this.p = from + (target - from) * ease(k);
      const px = Math.max(1, Math.round(open * this.p));
      if (px !== lastPx) {
        lastPx = px;
        if (samples) samples.push({ ms: Date.now() - t0, px });
        env.run(HERDR__COMMAND_ID.layoutResize, { id: this.id, px });
        if (target > 0 && env.find(env.layout(), this.id)?.hidden)
          env.run(HERDR__COMMAND_ID.layoutShow, { id: this.id });
        cx.notify();
      }
      if (k >= 1) return true;
      await cx.sleep(SIDEBAR_VISIBILITY__STEP_MS);
      if (token !== this.token) return false;
    }
  }
}

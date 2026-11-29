import type { AsyncContext } from "gpui-kit";
import type { HeaderProps, LayoutNode } from "../../components/header/types.js";
import {
  TAB_BAR__LEAVE_RENDER_MS,
  TAB_BAR__SIDEBAR_HIDE_SETTLE_MS,
  TAB_BAR__SIDEBAR_RESIZE_SETTLE_MS,
  TAB_BAR__SIDEBAR_SHOW_SETTLE_MS,
  TAB_BAR__SIDEBAR_STEP_MS,
} from "../../config/ui-settings/header/tab-bar.js";
import type { PanelVisibility } from "./panel-visibility.js";
import { sidebarEase } from "./sidebar-motion.js";
import { layoutEase, sidebarMotionMs, sidebarPlan } from "./sidebar-plan.js";

const SIDEBAR_LAYOUT_ID = "left-sidebar";

export type SmoothSidebarEnv = {
  run: (name: string, args?: Record<string, unknown>) => unknown;
  find: (node: LayoutNode | null | undefined, id: string) => LayoutNode | null;
  layout: () => LayoutNode | undefined;
  props: () => HeaderProps | undefined;
  setShared: (key: string, value: unknown) => void;
  write: (path: string, text: string) => Promise<unknown>;
};

export type SidebarPlan = { open: number; target: number; from: number };

type SidebarMotion = SidebarPlan & {
  dur: number;
  t0: number;
  kind: string;
  samples: { ms: number; px: number }[] | null;
};

export class SmoothSidebarMotion {
  constructor(
    private readonly visibility: () => PanelVisibility,
    private readonly env: SmoothSidebarEnv,
  ) {}

  toggle(cx: AsyncContext): void {
    this.start(
      cx,
      sidebarPlan(this.visibility(), this.env.find(this.env.layout(), SIDEBAR_LAYOUT_ID)),
    );
  }

  start(cx: AsyncContext, plan: SidebarPlan, onFinish?: () => void): void {
    const visibility = this.visibility();
    const token = ++visibility.token;
    visibility.busy = true;
    visibility.goal = plan.target;
    cx.spawn((taskCx) => this.run(taskCx, token, plan, onFinish));
  }

  private hiddenNow(): boolean {
    return Boolean(this.env.find(this.env.layout(), SIDEBAR_LAYOUT_ID)?.hidden);
  }

  private motionOf({ open, target, from }: SidebarPlan): SidebarMotion {
    const props = this.env.props();
    return {
      open,
      target,
      from,
      dur: sidebarMotionMs(Math.abs(target - from)),
      t0: Date.now(),
      kind: props?.motion === "layout" ? "layout" : "smooth",
      samples: props?.measureSidebar ? [] : null,
    };
  }

  private writeSamples(motion: SidebarMotion): void {
    if (!motion.samples) return;
    this.env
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

  private async run(
    cx: AsyncContext,
    token: number,
    plan: SidebarPlan,
    onFinish?: () => void,
  ): Promise<void> {
    const visibility = this.visibility();
    const { open, target } = plan;
    await cx.sleep(TAB_BAR__LEAVE_RENDER_MS);
    if (token !== visibility.token) return;
    if (!(await this.showFromHidden(cx, token, target))) return;
    const motion = this.motionOf(plan);
    if (!(await this.step(cx, token, motion))) return;
    this.writeSamples(motion);
    if (target === 0) {
      this.env.run("layout.hide", { id: SIDEBAR_LAYOUT_ID });
      await cx.sleep(TAB_BAR__SIDEBAR_HIDE_SETTLE_MS);
      if (token !== visibility.token) return;
      if (onFinish) this.env.run("layout.resize", { id: SIDEBAR_LAYOUT_ID, px: open });
    }
    if (onFinish) onFinish();
    else {
      this.env.run("layout.resize", { id: SIDEBAR_LAYOUT_ID, px: open });
      this.env.setShared("left-sidebar.collapsed", target === 0);
    }
    visibility.busy = false;
    visibility.goal = undefined;
    cx.notify();
  }

  private async showFromHidden(cx: AsyncContext, token: number, target: number): Promise<boolean> {
    if (target <= 0 || !this.hiddenNow()) return true;
    const visibility = this.visibility();
    this.env.run("layout.resize", { id: SIDEBAR_LAYOUT_ID, px: 1 });
    await cx.sleep(TAB_BAR__SIDEBAR_RESIZE_SETTLE_MS);
    if (token !== visibility.token) return false;
    this.env.run("layout.show", { id: SIDEBAR_LAYOUT_ID });
    await cx.sleep(TAB_BAR__SIDEBAR_SHOW_SETTLE_MS);
    return token === visibility.token;
  }

  private async step(cx: AsyncContext, token: number, motion: SidebarMotion): Promise<boolean> {
    const visibility = this.visibility();
    const { open, target, from, dur, t0, kind, samples } = motion;
    const ease = kind === "layout" ? layoutEase : sidebarEase;
    let lastPx = -1;
    for (;;) {
      const k = Math.min(1, (Date.now() - t0) / dur);
      visibility.p = from + (target - from) * ease(k);
      const px = Math.max(1, Math.round(open * visibility.p));
      if (px !== lastPx) {
        lastPx = px;
        if (samples) samples.push({ ms: Date.now() - t0, px });
        this.env.run("layout.resize", { id: SIDEBAR_LAYOUT_ID, px });
        if (target > 0 && this.hiddenNow()) this.env.run("layout.show", { id: SIDEBAR_LAYOUT_ID });
        cx.notify();
      }
      if (k >= 1) return true;
      await cx.sleep(TAB_BAR__SIDEBAR_STEP_MS);
      if (token !== visibility.token) return false;
    }
  }
}

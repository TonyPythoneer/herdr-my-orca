import { TAB_BAR__LEAVE_RENDER_MS, TAB_BAR__SIDEBAR_HIDE_SETTLE_MS, TAB_BAR__SIDEBAR_RESIZE_SETTLE_MS, TAB_BAR__SIDEBAR_SHOW_SETTLE_MS, TAB_BAR__SIDEBAR_STEP_MS } from "./tab-bar.js";
import { sidebarEase } from "./sidebar-motion.js";
import { layoutEase, sidebarMotionMs, sidebarPlan } from "./sidebar-plan.js";

                                                              
const SIDEBAR_LAYOUT_ID = "left-sidebar";
var SmoothSidebarMotion = class {
	visibility;
	env;
	constructor(visibility, env) {
		this.visibility = visibility;
		this.env = env;
	}
	toggle(cx) {
		this.start(cx, sidebarPlan(this.visibility(), this.env.find(this.env.layout(), SIDEBAR_LAYOUT_ID)));
	}
	start(cx, plan, onFinish) {
		const visibility = this.visibility();
		const token = ++visibility.token;
		visibility.busy = true;
		visibility.goal = plan.target;
		cx.spawn((taskCx) => this.run(taskCx, token, plan, onFinish));
	}
	hiddenNow() {
		return Boolean(this.env.find(this.env.layout(), SIDEBAR_LAYOUT_ID)?.hidden);
	}
	motionOf({ open, target, from }) {
		const props = this.env.props();
		return {
			open,
			target,
			from,
			dur: sidebarMotionMs(Math.abs(target - from)),
			t0: Date.now(),
			kind: props?.motion === "layout" ? "layout" : "smooth",
			samples: props?.measureSidebar ? [] : null
		};
	}
	writeSamples(motion) {
		if (!motion.samples) return;
		this.env.write(`/tmp/sidebar-motion-${motion.t0}.json`, JSON.stringify({
			motion: motion.kind,
			open: motion.open,
			target: motion.target,
			dur: motion.dur,
			samples: motion.samples
		})).catch(() => {});
	}
	async run(cx, token, plan, onFinish) {
		const visibility = this.visibility();
		const { open, target } = plan;
		await cx.sleep(1);
		if (token !== visibility.token) return;
		if (!await this.showFromHidden(cx, token, target)) return;
		const motion = this.motionOf(plan);
		if (!await this.step(cx, token, motion)) return;
		this.writeSamples(motion);
		if (target === 0) {
			this.env.run("layout.hide", { id: SIDEBAR_LAYOUT_ID });
			await cx.sleep(80);
			if (token !== visibility.token) return;
			if (onFinish) this.env.run("layout.resize", {
				id: SIDEBAR_LAYOUT_ID,
				px: open
			});
		}
		if (onFinish) onFinish();
		else {
			this.env.run("layout.resize", {
				id: SIDEBAR_LAYOUT_ID,
				px: open
			});
			this.env.setShared("left-sidebar.collapsed", target === 0);
		}
		visibility.busy = false;
		visibility.goal = void 0;
		cx.notify();
	}
	async showFromHidden(cx, token, target) {
		if (target <= 0 || !this.hiddenNow()) return true;
		const visibility = this.visibility();
		this.env.run("layout.resize", {
			id: SIDEBAR_LAYOUT_ID,
			px: 1
		});
		await cx.sleep(80);
		if (token !== visibility.token) return false;
		this.env.run("layout.show", { id: SIDEBAR_LAYOUT_ID });
		await cx.sleep(50);
		return token === visibility.token;
	}
	async step(cx, token, motion) {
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
				if (samples) samples.push({
					ms: Date.now() - t0,
					px
				});
				this.env.run("layout.resize", {
					id: SIDEBAR_LAYOUT_ID,
					px
				});
				if (target > 0 && this.hiddenNow()) this.env.run("layout.show", { id: SIDEBAR_LAYOUT_ID });
				cx.notify();
			}
			if (k >= 1) return true;
			await cx.sleep(16);
			if (token !== visibility.token) return false;
		}
	}
};

export { SmoothSidebarMotion };

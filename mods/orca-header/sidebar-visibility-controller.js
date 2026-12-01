import { HERDR__COMMAND_ID } from "./herdr-commands.js";
import { SIDEBAR_ANIMATION__DURATION_MS } from "./sidebar-animation.js";
import { TAB_BAR__SIDEBAR_MIN_OPEN_PX } from "./tab-bar.js";
import { SIDEBAR_VISIBILITY__CLOCK_GUARD_MS, SIDEBAR_VISIBILITY__HIDE_STABILIZATION_DELAY_MS, SIDEBAR_VISIBILITY__LEAVE_RENDER_MS, SIDEBAR_VISIBILITY__MEASURE_FALLBACK_DELAY_MS, SIDEBAR_VISIBILITY__PIN_STABILIZATION_DELAY_MS, SIDEBAR_VISIBILITY__RESIZE_STABILIZATION_DELAY_MS, SIDEBAR_VISIBILITY__SHOW_STABILIZATION_DELAY_MS, SIDEBAR_VISIBILITY__STEP_MS } from "./sidebar-visibility.js";
import { sidebarEase } from "./sidebar-motion.js";
import { layoutSidebarEase, sidebarMotionMs } from "./sidebar-plan.js";

                                                                      
var SidebarVisibilityController = class {
	id;
	defaultOpen;
	pin;
	after;
	measure;
	busy = false;
	token = 0;
	goal = 0;
	openPx = 0;
	p = 1;
	active = false;
	finishing = false;
	lastPx = void 0;
	samples = null;
	start = 0;
	clockPx = 1;
	holdPx = void 0;
	afterMove = void 0;
	constructor(spec) {
		this.id = spec.id;
		this.defaultOpen = spec.defaultOpen;
		this.pin = spec.pin ?? (() => null);
		this.after = spec.after ?? (() => {});
		this.measure = spec.measure;
	}
	open(node) {
		const px = node?.size?.px;
		if (!this.busy && !this.openPx && px !== void 0 && px >= 120) this.openPx = px;
		return this.openPx || this.defaultOpen;
	}
	toggle(cx, env) {
		const node = env.find(env.layout(), this.id);
		this.move(cx, env, {
			node,
			open: this.open(node),
			target: this.nextGoal(node)
		});
	}
	move(cx, env, { node, open, target, before, after, pin }) {
		const wasHidden = Boolean(node?.hidden);
		const token = ++this.token;
		this.busy = true;
		this.goal = target;
		this.active = false;
		this.finishing = false;
		this.lastPx = void 0;
		this.afterMove = after;
		this.holdPx = pin;
		this.start = Date.now();
		this.samples = env.props()?.[this.measure] ? [] : null;
		cx.spawn(async (taskCx) => {
			await taskCx.sleep(1);
			if (token !== this.token) return;
			if (!await this.prepare(taskCx, env, {
				token,
				target,
				open,
				wasHidden,
				before
			})) return;
			this.active = true;
			this.clockPx = Math.max(1, Math.round(open * target)) / env.zoom();
			taskCx.notify();
			await taskCx.sleep(120);
			if (token !== this.token || !this.busy || this.finishing) return;
			if (this.lastPx === void 0) return this.stepByTimer(taskCx, env, token, target, open);
			await taskCx.sleep(650);
			if (token === this.token && this.busy && !this.finishing) this.size({ width: this.clockPx }, taskCx, env);
		});
	}
	nextGoal(node) {
		if (this.busy) return 1 - (this.goal ?? 0);
		return node?.hidden ? 1 : 0;
	}
	async prepare(cx, env, { token, target, open, wasHidden, before }) {
		const pin = this.holdPx !== void 0 ? this.holdPx : this.pin(open, wasHidden);
		if (pin != null) env.pin(pin);
		before?.();
		if (pin != null) {
			await cx.sleep(80);
			if (token !== this.token) return false;
		}
		if (target > 0 && env.find(env.layout(), this.id)?.hidden) {
			env.run(HERDR__COMMAND_ID.layoutResize, {
				id: this.id,
				px: 1
			});
			await cx.sleep(80);
			if (token !== this.token) return false;
			env.run(HERDR__COMMAND_ID.layoutShow, { id: this.id });
			await cx.sleep(50);
			if (token !== this.token) return false;
		}
		return true;
	}
	stepByTimer(cx, env, token, target, open) {
		const to = Math.max(1, Math.round(open * target));
		const current = Math.round(env.find(env.layout(), this.id)?.size?.px ?? to);
		const from = Math.max(1, Math.min(open, current));
		const ticks = Math.max(1, Math.round(500 / 16));
		cx.spawn(async (stepCx) => {
			for (let i = 1; i <= ticks; i++) {
				const k = i / ticks;
				const eased = k * k * (3 - 2 * k);
				const px = i === ticks ? to : from + (to - from) * eased;
				this.size({ width: px / env.zoom() }, stepCx, env);
				if (this.finishing) return;
				await stepCx.sleep(16);
				if (token !== this.token) return;
			}
		});
	}
	size(size, cx, env) {
		if (!this.busy || !this.active || this.finishing) return;
		const open = this.openPx || this.defaultOpen;
		const to = Math.max(1, Math.round(open * (this.goal ?? 0)));
		const width = Math.round(size.width * env.zoom());
		const px = Math.max(1, Math.min(Math.max(open, to), width));
		this.p = px / open;
		this.emitWidth(px, env);
		if ((this.goal ?? 0) > 0 && env.find(env.layout(), this.id)?.hidden) env.run(HERDR__COMMAND_ID.layoutShow, { id: this.id });
		if (px !== to) return;
		this.finishing = true;
		this.finish(cx, env, open);
	}
	emitWidth(px, env) {
		if (px === this.lastPx) return;
		this.lastPx = px;
		if (this.samples) this.samples.push({
			ms: Date.now() - this.start,
			px
		});
		env.run(HERDR__COMMAND_ID.layoutResize, {
			id: this.id,
			px
		});
	}
	finish(cx, env, open) {
		const token = this.token;
		const target = this.goal ?? 0;
		const start = this.start;
		const samples = this.samples;
		cx.spawn(async (finishCx) => {
			await finishCx.sleep(1);
			if (token !== this.token) return;
			if (samples) env.write(`/tmp/${this.id}-native-${start}.json`, JSON.stringify({
				target,
				open,
				samples
			})).catch(() => {});
			if (target === 0) {
				env.run(HERDR__COMMAND_ID.layoutHide, { id: this.id });
				await finishCx.sleep(80);
				if (token !== this.token) return;
			}
			if (target === 0 || target === 1) env.run(HERDR__COMMAND_ID.layoutResize, {
				id: this.id,
				px: open
			});
			this.after(target);
			this.busy = false;
			env.release();
			this.active = false;
			this.lastPx = void 0;
			const afterMove = this.afterMove;
			this.afterMove = void 0;
			afterMove?.();
			finishCx.notify();
		});
	}
	moveStepped(cx, env, plan, onFinish) {
		const token = ++this.token;
		this.busy = true;
		this.goal = plan.target;
		cx.spawn((taskCx) => this.runStepped(taskCx, env, token, plan, onFinish));
	}
	async runStepped(cx, env, token, plan, onFinish) {
		const { open, target } = plan;
		await cx.sleep(1);
		if (token !== this.token) return;
		if (!await this.showWhenHidden(cx, env, token, target)) return;
		const motion = this.steppedMotionOf(env, plan);
		if (!await this.stepThrough(cx, env, token, motion)) return;
		this.writeSteppedSamples(env, motion);
		if (target === 0) {
			env.run(HERDR__COMMAND_ID.layoutHide, { id: this.id });
			await cx.sleep(80);
			if (token !== this.token) return;
			if (onFinish) env.run(HERDR__COMMAND_ID.layoutResize, {
				id: this.id,
				px: open
			});
		}
		if (onFinish) onFinish();
		else {
			env.run(HERDR__COMMAND_ID.layoutResize, {
				id: this.id,
				px: open
			});
			this.after(target);
		}
		this.busy = false;
		this.goal = void 0;
		cx.notify();
	}
	async showWhenHidden(cx, env, token, target) {
		if (target <= 0 || !env.find(env.layout(), this.id)?.hidden) return true;
		env.run(HERDR__COMMAND_ID.layoutResize, {
			id: this.id,
			px: 1
		});
		await cx.sleep(80);
		if (token !== this.token) return false;
		env.run(HERDR__COMMAND_ID.layoutShow, { id: this.id });
		await cx.sleep(50);
		return token === this.token;
	}
	steppedMotionOf(env, plan) {
		const props = env.props();
		return {
			...plan,
			dur: sidebarMotionMs(Math.abs(plan.target - plan.from)),
			t0: Date.now(),
			kind: props?.motion === "layout" ? "layout" : "smooth",
			samples: props?.[this.measure] ? [] : null
		};
	}
	writeSteppedSamples(env, motion) {
		if (!motion.samples) return;
		env.write(`/tmp/sidebar-motion-${motion.t0}.json`, JSON.stringify({
			motion: motion.kind,
			open: motion.open,
			target: motion.target,
			dur: motion.dur,
			samples: motion.samples
		})).catch(() => {});
	}
	async stepThrough(cx, env, token, motion) {
		const { open, target, from, dur, t0, kind, samples } = motion;
		const ease = kind === "layout" ? layoutSidebarEase : sidebarEase;
		let lastPx = -1;
		for (;;) {
			const k = Math.min(1, (Date.now() - t0) / dur);
			this.p = from + (target - from) * ease(k);
			const px = Math.max(1, Math.round(open * this.p));
			if (px !== lastPx) {
				lastPx = px;
				if (samples) samples.push({
					ms: Date.now() - t0,
					px
				});
				env.run(HERDR__COMMAND_ID.layoutResize, {
					id: this.id,
					px
				});
				if (target > 0 && env.find(env.layout(), this.id)?.hidden) env.run(HERDR__COMMAND_ID.layoutShow, { id: this.id });
				cx.notify();
			}
			if (k >= 1) return true;
			await cx.sleep(16);
			if (token !== this.token) return false;
		}
	}
};

export { SidebarVisibilityController };

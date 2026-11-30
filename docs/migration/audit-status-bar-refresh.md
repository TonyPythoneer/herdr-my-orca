# Audit: bottom status bar refresh button divergence

Question: did the hand-written delivered `mods/orca-status-bar/main.js` and its TypeScript source behave differently for the refresh control?

Evidence:

- The button handler `.on_click((_event, clickCx) => this.refreshUsage(clickCx, true))` is identical in the first commit that introduced it (`3f24d71`), in the hand-written delivered file at `2bd2aea~12` and in the TypeScript source. Only the construction moved into `refreshUsageButton`.
- The `refresh` command loop (`nextCommand() === "refresh"` calling `refreshUsage(jobCx, true)`), the fallback timer and the folder watches are identical between the delivered file and the source (normalized diff, comments removed, formatted with the repository formatter; remaining differences are bundler output such as `1e3` and `void 0`).
- The delivered file is now generated from the source (`mods/orca-status-bar/main.js` build row), so a divergence can no longer exist; `build-orca-ui.ts --check` fails on any drift.
- Throttle semantics, now in `src/composables/usage-refresh/refresh-gate.ts` and covered by `test/composables/usage-refresh/refresh-gate.test.ts`: an in-flight refresh blocks every request including a forced one; a forced request bypasses only the 2000 ms minimum interval.
- The spin and the foreground tint follow `isRefreshing`, and `refreshUsage` calls `cx.notify()` before spawning, as asserted by `test/components/bottom-status-bar/status-flow.test.ts` ("the refresh button and the segments run their commands when clicked").

Finding: no behavioral divergence in the refresh path. The one user-visible nuance is that a click during an in-flight refresh is ignored silently. It is the behavior of every recorded version, so it is preserved. The previously noted divergence is not reproducible from the code history; native behavior is NOT RUN.

Follow-up source comparison (2026-11-30): the TypeScript source was missing the stable ID on the refresh button and still passed legacy `st-*` IDs to maintenance segments, while the delivered `mods/orca-status-bar/main.js` already used the canonical IDs. The source now consumes `BOTTOM_STATUS_BAR__REFRESH_USAGE_BUTTON_ID` and the four segment definitions. The typed source also now delegates worktree polling and movement to `WorktreeFollow`, matching the delivered entry's existing composable integration. The behavior suite passes (28 tests); native validation is NOT RUN and the typed bundle has not yet been rebuilt.

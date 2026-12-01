---
name: herdr-app-always-goes-live
description: "Required before Herdr UI/config edits; repo is authoritative."
---

Repo ALWAYS wins; ignore live state for development, never reverse-sync. Follow AGENTS.md; live is delivery only. Native UI E2E source and observer tests live in `src/test/native-ui-e2e/`.

Authorized + available target only: mkdir/cp changed verified deliverables to ~/.config/herdr-app/ (exclude tests/goldens); rm obsolete owned files/mods/layout references/state entries. Verify cmp, modes, herdr-app status; herdr-app check repo only. Report copies/deletes/unchecked items.

Full reset requires explicit request + confirmed deletions: replace mods/orca-*, layouts, themes; per-file cp/rm, rm -r old mods, no rsync. Preserve user/runtime data, icons, remaining layout state, host mods, typings, jsconfig, backups, AGENTS.md. No unasked commits/live probe mods.

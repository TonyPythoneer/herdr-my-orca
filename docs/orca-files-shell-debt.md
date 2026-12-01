# orca-files shell-path debt

Notes removed from source during the TypeScript conversion (AGENTS.md forbids explanatory source comments). They record known limits that still apply.

- `editor-path.ts`: the path can change between the check and the host write. Use a directory-handle API when the host provides one.
- `delete-target.ts`: path components can change between the checks and `rm`. Use host directory-handle-relative deletion when Herdr exposes it.
- `file-mutation.ts`: shell path checks and mutation are not atomic. Use a host directory-handle API when available.
- `text-search.ts`: POSIX character classes such as `[[:alpha:],]` are not tracked for `rg`. Upgrade when needed.

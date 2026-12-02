# Distribution

Each branch has one job.

- `develop` is the source and workflow branch. Open development PRs against it.
- `main` holds released source. Merging `develop` into `main` publishes a release.
  Merge that PR with **Create a merge commit**. A rebase or squash merge rewrites
  the commits, so the next `develop` PR into `main` replays them or conflicts.
- `distribution` is the installable Herdr tree. Only CI updates it.

Use `ci/main-with-full-process` to exercise the full non-native pipeline
independently of publishing. A push to that branch runs the same build and
verification jobs.

Release commits on `distribution` contain `mods/`, `layouts/`, `themes/`, the host
configuration, installation instructions and provenance. Each release and rollback
extends the existing history.

## Verification and provenance

CI builds from the exact source SHA. The build verifies its source-derived mod and
asset inventory, creates a ZIP and checks that unpacking reproduces the built
files. The test job runs the full suite against the unpacked ZIP. When a
push to `main` passes the CI gate, the publisher downloads the same artifact ID
used by the test job, verifies the SHA and ZIP checksum again, and creates the
release commit. The publisher serializes updates, checks that its source is still
the tip of `main` and rejects requests older than a release already published.

`release-manifest.json` identifies the source commit, Node, Vite+, pnpm and target
Herdr App versions, the GitHub run and attempt, and the SHA-256 of the original ZIP. The workflow retains the ZIP,
checksum and debug maps for 90 days. Native acceptance, screenshots and native
benchmarks are recorded as `NOT RUN` under the current repository rules.

## Setup

Complete these steps before the first merge into `main`.

1. Create `distribution` from `cd66ce6`, the last installable `main` commit, so
   existing clones fast-forward to the first release.
2. Add a ruleset on `distribution` that blocks deletion and force pushes. The
   publisher refuses to run without it. CI publishes with the workflow token as a
   fast-forward push, which the ruleset allows. The ruleset does not stop the
   repository owner from pushing by hand.
3. Optionally, add a ruleset on `main` that requires a pull request with no
   required approvals and blocks deletion and force pushes. Any push to `main`
   publishes, so this keeps merged PRs as the only way to release.

Keep `main` as the default branch. GitHub offers manual workflow runs, such as a
rollback, only for workflows on the default branch.

## Rollback

In GitHub Actions, run `CI` from `main` with `rollback_commit` set to the
full SHA of an earlier published commit on `distribution`. The publisher checks that
the commit is on the first-parent release history and has a valid distribution
tree and manifest. It appends a commit with that exact Git tree and needs no
build or retained ZIP. Installation and upgrades follow the
[installation instructions](install.md).

## Resolve a runtime frame to TypeScript

Use the run ID, source SHA and attempt in the release manifest to find the
matching `herdr-debug-maps-<sha>-<attempt>` artifact from CI. The map for
`mods/orca-header/main.js` is `orca-header/main.js.map` in the debug download.
For a frame at line 120, column 15, use Node’s source-map reader on a development
machine.

```sh
node -e 'const {SourceMap}=require("node:module"); const fs=require("node:fs"); const [map,line,column]=process.argv.slice(1); console.log(new SourceMap(JSON.parse(fs.readFileSync(map))).findOrigin(Number(line),Number(column)))' orca-header/main.js.map 120 15
```

The result identifies the original TypeScript path, line and column. Open that
file at the source SHA in the release manifest.

If CI has expired the map, check out the recorded source SHA and rerun
`vp run deploy` using the recorded toolchain versions. Compare the bundle bytes
against the released file before using the regenerated map.

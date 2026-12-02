# Distribution

`develop` is the source and workflow branch. Open development PRs against it. Use
`ci/main-with-full-process` to exercise the full non-native pipeline independently
of publishing. A push to that branch runs the same build and verification jobs.

`main` is the installable Herdr tree. Release commits contain `mods/`, `layouts/`,
`themes/`, the host configuration, installation instructions and provenance. The
first release commit replaces the tree and retains the previous tip as its parent.
Subsequent releases and rollbacks also extend the existing history.

## Verification and provenance

CI builds from the exact source SHA. The build verifies its source-derived mod and
asset inventory, creates a ZIP and checks that unpacking reproduces the built
files. The test job runs the full suite against the unpacked ZIP. When a
`develop` push passes the CI gate, the publisher downloads the same artifact ID
used by the test job, verifies the SHA and ZIP checksum again, and creates the
release commit. The publisher serializes updates, checks that its source is still
the tip of `develop` and rejects requests older than a release already published.

`release-manifest.json` identifies the source commit, Node, Vite+, pnpm and target
Herdr App versions, the GitHub run and attempt, and the SHA-256 of the original ZIP. The workflow retains the ZIP,
checksum and debug maps for 90 days. Native acceptance, screenshots and native
benchmarks are recorded as `NOT RUN` under the current repository rules.

## Cutover

The repository owner configures these GitHub controls before approving the first
publication.

1. Protect `develop` with a pull-request and approval requirement, the required
   `CI` status from GitHub Actions, an up-to-date base, and rules against deletion
   and force pushes. Keep the publisher out of the bypass list for `develop`.
2. Protect `main` with a rule restricting updates to a dedicated GitHub App
   installed only on this repository. Give the app repository contents write
   permission. Use a separate rule with an empty bypass list to block deletion and
   force pushes. Keep other actors out of the update rule’s bypass list.
3. Create the `distribution-main` environment. Permit deployments from the
   `develop` branch only and require owner review. Store
   `DISTRIBUTION_APP_CLIENT_ID` as an environment variable and
   `DISTRIBUTION_APP_PRIVATE_KEY` as an environment secret.
4. Set the default branch to `develop` before the first publication removes the
   workflows from `main`. GitHub uses the default branch to discover manual
   workflows. Installation links still explicitly point to `main`.
5. Run the pipeline on `ci/main-with-full-process`. Exercise the App, rulesets
   and environment restrictions in an isolated GitHub repository with the same
   branch names. Verify a rejected direct human push, successful CI publication,
   rejection of a force push, and a rollback extending `main`. Then approve
   the `develop` push deployment for the reviewed commit.

Before it requests a token from the publishing App, the workflow checks the
default branch and active branch rules. Verify the App bypass list and deployment
reviewers in GitHub settings during cutover.

## Rollback

In GitHub Actions, run `CI` from `develop` with `rollback_commit` set to the
full SHA of an earlier published commit on `main`. The publisher checks that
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

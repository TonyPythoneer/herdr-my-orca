import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import type { ExecResult } from "herdr";
import {
  displayPushDestination,
  forcePushConfirmed,
  forcePushTarget,
  pushArgs,
  pushConfigured,
  redactPushOutput,
  resolvePushTarget,
  type ForcePushTarget,
  type PushGit,
} from "../../../../src/services/source-control/push-target.js";
import {
  prepareCreatePr,
  createPr,
  type PrSnapshot,
} from "../../../../src/services/source-control/create-pr.js";

type Answer = ExecResult | (() => ExecResult);
type Answers = Record<string, Answer>;
type Repo = Record<string, unknown>;
type PrState = {
  branch: string;
  oid: string;
  remote: string[];
  merge: string[];
  urls: string;
  symbolic: ExecResult;
  head: ExecResult;
  repo: Repo;
  gh?: Answer | ((args: string[]) => ExecResult);
  remoteCode?: number;
  urlCode?: number;
  mergeCode?: number;
};
type Outcome<T> = { ok?: T; error?: string };

const OID = "a".repeat(40),
  TRACKED = "b".repeat(40);

const PUSH_BASE: Answers = {
  "symbolic-ref --quiet HEAD": { code: 0, stdout: "refs/heads/topic\n", stderr: "" },
  "for-each-ref": {
    code: 0,
    stdout:
      "refs/heads/topic\0origin\0refs/heads/topic\0refs/remotes/origin/topic\0origin\0refs/heads/topic\0refs/remotes/origin/topic",
    stderr: "",
  },
  "config --get-all remote.origin.push": { code: 1, stdout: "", stderr: "" },
  "config --get push.default": { code: 1, stdout: "", stderr: "" },
  "config --bool --get remote.origin.mirror": { code: 1, stdout: "", stderr: "" },
  "config --get-all branch.topic.merge": { code: 0, stdout: "refs/heads/topic\n", stderr: "" },
  "remote get-url --push --all origin": {
    code: 0,
    stdout: "https://u:p@example.com/r.git\n",
    stderr: "",
  },
  "rev-parse --verify HEAD^{commit}": { code: 0, stdout: `${OID}\n`, stderr: "" },
  "rev-parse --verify refs/remotes/origin/topic^{commit}": {
    code: 0,
    stdout: `${TRACKED}\n`,
    stderr: "",
  },
  "push --no-follow-tags": {
    code: 0,
    stdout: "pushed https://u:p@example.com/r.git\n",
    stderr: "warn https://x:y@example.com/r.git?token=1",
  },
};
const row = (...f: string[]): string => f.join("\0");
const MUTATIONS: Record<string, Answers> = {
  base: {},
  detached: { "symbolic-ref --quiet HEAD": { code: 1, stdout: "", stderr: "" } },
  notBranch: { "symbolic-ref --quiet HEAD": { code: 0, stdout: "HEAD\n", stderr: "" } },
  refsFail: { "for-each-ref": { code: 1, stdout: "", stderr: "" } },
  refsTwo: {
    "for-each-ref": {
      code: 0,
      stdout: `${row("refs/heads/topic", "origin", "refs/heads/topic", "t", "origin", "refs/heads/topic", "t")}\n${row("refs/heads/topic", "origin", "refs/heads/topic", "t", "origin", "refs/heads/topic", "t")}`,
      stderr: "",
    },
  },
  refsNone: {
    "for-each-ref": {
      code: 0,
      stdout: row("refs/heads/other", "origin", "refs/heads/x", "t", "origin", "refs/heads/x", "t"),
      stderr: "",
    },
  },
  refsEmpty: { "for-each-ref": { code: 0, stdout: "", stderr: "" } },
  noPushRefUpstreamSame: {
    "for-each-ref": {
      code: 0,
      stdout: row(
        "refs/heads/topic",
        "origin",
        "",
        "refs/remotes/origin/up",
        "origin",
        "refs/heads/up",
        "refs/remotes/origin/up",
      ),
      stderr: "",
    },
  },
  noPushRefUpstreamOther: {
    "for-each-ref": {
      code: 0,
      stdout: row(
        "refs/heads/topic",
        "origin",
        "",
        "refs/remotes/origin/up",
        "fork",
        "refs/heads/up",
        "refs/remotes/origin/up",
      ),
      stderr: "",
    },
  },
  noPushRefTrackingDiffers: {
    "for-each-ref": {
      code: 0,
      stdout: row(
        "refs/heads/topic",
        "origin",
        "",
        "refs/remotes/origin/up",
        "origin",
        "refs/heads/up",
        "refs/remotes/origin/other",
      ),
      stderr: "",
    },
  },
  remoteDot: {
    "for-each-ref": {
      code: 0,
      stdout: row("refs/heads/topic", ".", "refs/heads/topic", "t", ".", "refs/heads/topic", "t"),
      stderr: "",
    },
  },
  remoteDash: {
    "for-each-ref": {
      code: 0,
      stdout: row("refs/heads/topic", "-x", "refs/heads/topic", "t", "-x", "refs/heads/topic", "t"),
      stderr: "",
    },
  },
  remoteMissing: {
    "for-each-ref": {
      code: 0,
      stdout: row("refs/heads/topic", "", "refs/heads/topic", "t", "", "refs/heads/topic", "t"),
      stderr: "",
    },
  },
  refNotBranch: {
    "for-each-ref": {
      code: 0,
      stdout: row("refs/heads/topic", "origin", "refs/tags/v1", "t", "origin", "refs/tags/v1", "t"),
      stderr: "",
    },
  },
  customPush: { "config --get-all remote.origin.push": { code: 0, stdout: "x:y", stderr: "" } },
  customPushUnknown: { "config --get-all remote.origin.push": { code: 2, stdout: "", stderr: "" } },
  policyUnknown: { "config --get push.default": { code: 2, stdout: "", stderr: "" } },
  policyMatching: { "config --get push.default": { code: 0, stdout: "Matching\n", stderr: "" } },
  policyNothing: { "config --get push.default": { code: 0, stdout: "nothing", stderr: "" } },
  policySimple: { "config --get push.default": { code: 0, stdout: "simple", stderr: "" } },
  mirrorUnknown: {
    "config --bool --get remote.origin.mirror": { code: 2, stdout: "", stderr: "" },
  },
  mirrorTrue: {
    "config --bool --get remote.origin.mirror": { code: 0, stdout: "true", stderr: "" },
  },
  mirrorFalse: {
    "config --bool --get remote.origin.mirror": { code: 0, stdout: "false\n", stderr: "" },
  },
  upstreamUnknown: { "config --get-all branch.topic.merge": { code: 2, stdout: "", stderr: "" } },
  upstreamEmpty: { "config --get-all branch.topic.merge": { code: 0, stdout: "\n", stderr: "" } },
  upstreamTwo: { "config --get-all branch.topic.merge": { code: 0, stdout: "a\nb", stderr: "" } },
  upstreamAbsent: { "config --get-all branch.topic.merge": { code: 1, stdout: "", stderr: "" } },
  urlFail: { "remote get-url --push --all origin": { code: 1, stdout: "", stderr: "" } },
  urlEmpty: { "remote get-url --push --all origin": { code: 0, stdout: "\n", stderr: "" } },
  urlTwo: { "remote get-url --push --all origin": { code: 0, stdout: "a\nb", stderr: "" } },
  oidFail: { "rev-parse --verify HEAD^{commit}": { code: 1, stdout: "", stderr: "" } },
  oidBad: { "rev-parse --verify HEAD^{commit}": { code: 0, stdout: "xyz\n", stderr: "" } },
  oid64: {
    "rev-parse --verify HEAD^{commit}": { code: 0, stdout: `${"c".repeat(64)}\n`, stderr: "" },
  },
  trackingNotRemote: {
    "for-each-ref": {
      code: 0,
      stdout: row(
        "refs/heads/topic",
        "origin",
        "refs/heads/topic",
        "refs/heads/topic",
        "origin",
        "refs/heads/topic",
        "refs/heads/topic",
      ),
      stderr: "",
    },
  },
  trackedFail: {
    "rev-parse --verify refs/remotes/origin/topic^{commit}": { code: 1, stdout: "", stderr: "" },
  },
  trackedBad: {
    "rev-parse --verify refs/remotes/origin/topic^{commit}": {
      code: 0,
      stdout: "nothex",
      stderr: "",
    },
  },
  pushFails: {
    "push --no-follow-tags": {
      code: 1,
      stdout: "no https://u:p@example.com/r.git",
      stderr: "denied",
    },
  },
  pushThrows: {
    "push --no-follow-tags": () => {
      throw new Error("boom https://u:p@example.com/r.git");
    },
  },
  pushThrowsText: {
    "push --no-follow-tags": () => {
      throw "text";
    },
  },
};

function pushGit(mutation: string, calls: string[] = []): PushGit {
  const script: Answers = { ...PUSH_BASE, ...MUTATIONS[mutation] };
  return async (args: string[]) => {
    calls.push(args.join(" "));
    const line = args.join(" ");
    for (const [needle, answer] of Object.entries(script))
      if (line.includes(needle)) return typeof answer === "function" ? answer() : answer;
    return { code: 0, stdout: "", stderr: "" };
  };
}

async function outcome<T>(fn: () => Promise<T>): Promise<Outcome<T>> {
  try {
    return { ok: await fn() };
  } catch (e) {
    return { error: e instanceof Error ? e.message : `non-error: ${String(e)}` };
  }
}

const GH_URL = "git@github.com:owner/repo.git";
function prState(over: Partial<PrState> = {}): PrState {
  return {
    branch: "topic",
    oid: OID,
    remote: ["origin\0"],
    merge: ["refs/heads/topic\0"],
    urls: `${GH_URL}\n`,
    symbolic: { code: 0, stdout: "refs/heads/topic\n", stderr: "" },
    head: { code: 0, stdout: `${OID}\n`, stderr: "" },
    repo: {
      id: "R",
      nameWithOwner: "owner/repo",
      isArchived: false,
      isFork: false,
      defaultBranchRef: { name: "main", target: { oid: "base" } },
      ref: { name: "topic", prefix: "refs/heads/", target: { oid: OID } },
    },
    gh: undefined,
    ...over,
  };
}
function prGit(s: PrState, calls: string[]): PrGitFn {
  return async (args: string[]) => {
    calls.push(args.join(" "));
    if (args[0] === "symbolic-ref") return s.symbolic;
    if (args[0] === "rev-parse") return s.head;
    if (args[0] === "config" && (args.at(-1) as string).endsWith(".remote"))
      return { code: s.remoteCode ?? 0, stdout: s.remote[0], stderr: "no remote" };
    if (args[0] === "config")
      return { code: s.mergeCode ?? 0, stdout: s.merge[0], stderr: "no merge" };
    if (args[0] === "remote") return { code: s.urlCode ?? 0, stdout: s.urls, stderr: "no url" };
    throw new Error(`unexpected git ${String(args)}`);
  };
}
type PrGitFn = (args: string[]) => Promise<ExecResult>;
function prGh(s: PrState, calls: string[], mutationResult?: unknown): PrGitFn {
  return async (args: string[]) => {
    calls.push(args.filter((a) => !a.startsWith("query=")).join(" "));
    if (s.gh) return typeof s.gh === "function" ? s.gh(args) : (s.gh as ExecResult);
    const isMutation = args.some((a) => a.startsWith("query=mutation"));
    if (isMutation)
      return {
        code: 0,
        stdout: JSON.stringify({
          data: mutationResult ?? {
            createPullRequest: {
              pullRequest: { number: 7, url: "https://github.com/owner/repo/pull/7" },
            },
          },
        }),
        stderr: "",
      };
    return { code: 0, stdout: JSON.stringify({ data: { repository: s.repo } }), stderr: "" };
  };
}
const clone = <T>(value: T): T => structuredClone(value);
const repoWith = (patch: Repo): Repo => ({ ...clone(prState().repo), ...patch });

const PR_CASES: Record<string, Partial<PrState>> = {
  base: {},
  noSymbolic: { symbolic: { code: 1, stderr: "bad", stdout: "" } },
  notBranch: { symbolic: { code: 0, stdout: "refs/tags/x\n", stderr: "" } },
  headFail: { head: { code: 1, stderr: "", stdout: "" } },
  remoteMissing: { remoteCode: 1 },
  remoteTwo: { remote: ["a\0b\0"] },
  remoteNoNul: { remote: ["origin"] },
  remoteEmpty: { remote: ["\0"] },
  remoteNewline: { remote: ["or\nigin\0"] },
  mergeMissing: { mergeCode: 1 },
  remoteDot: { remote: [".\0"] },
  remoteDash: { remote: ["-x\0"] },
  mergeNotBranch: { merge: ["refs/tags/x\0"] },
  urlFail: { urlCode: 1 },
  urlTwo: { urls: `${GH_URL}\nhttps://github.com/o/r\n` },
  urlHttps: { urls: "https://github.com/owner/repo\n" },
  urlHttpsGit: { urls: "https://github.com/owner/repo.git\n" },
  urlCreds: { urls: "https://t@github.com/owner/repo\n" },
  urlOther: { urls: "git@gitlab.com:owner/repo.git\n" },
  urlDotRepo: { urls: "git@github.com:owner/..\n" },
  urlSingleDot: { urls: "git@github.com:owner/.\n" },
  ghFail: { gh: { code: 1, stderr: "gh broke", stdout: "" } },
  ghFailStdout: { gh: { code: 1, stderr: "", stdout: "out msg" } },
  ghFailNothing: { gh: { code: 1, stderr: "", stdout: "" } },
  ghBadJson: { gh: { code: 0, stdout: "nope", stderr: "" } },
  ghErrors: {
    gh: {
      code: 0,
      stdout: JSON.stringify({ errors: [{ message: "a" }, { message: "b" }] }),
      stderr: "",
    },
  },
  ghNoData: { gh: { code: 0, stdout: JSON.stringify({}), stderr: "" } },
  ghNullRepo: {
    gh: { code: 0, stdout: JSON.stringify({ data: { repository: null } }), stderr: "" },
  },
  noId: { repo: repoWith({ id: "" }) },
  archived: { repo: repoWith({ isArchived: true }) },
  fork: { repo: repoWith({ isFork: true }) },
  nameMismatch: { repo: repoWith({ nameWithOwner: "x/y" }) },
  nameCase: { repo: repoWith({ nameWithOwner: "Owner/Repo" }) },
  noBase: { repo: repoWith({ defaultBranchRef: null }) },
  noBaseOid: { repo: repoWith({ defaultBranchRef: { name: "main", target: {} } }) },
  prefix: {
    repo: repoWith({ ref: { name: "topic", prefix: "refs/tags/", target: { oid: OID } } }),
  },
  refName: {
    repo: repoWith({ ref: { name: "other", prefix: "refs/heads/", target: { oid: OID } } }),
  },
  refOid: {
    repo: repoWith({ ref: { name: "topic", prefix: "refs/heads/", target: { oid: "zzz" } } }),
  },
  refNull: { repo: repoWith({ ref: null }) },
  defaultBranch: {
    repo: repoWith({ defaultBranchRef: { name: "topic", target: { oid: "base" } } }),
  },
};

type Expected = { ok: unknown } | { error: string };
type Confirmation = "always" | "secondFalse" | "firstFalse";
type PrCreation = {
  state?: Partial<PrState>;
  current?: () => boolean;
  title?: string;
  draft?: boolean;
  mutation?: unknown;
};

const CONFIRMATIONS: Record<Confirmation, boolean[]> = {
  always: [],
  secondFalse: [true, false],
  firstFalse: [false],
};
const confirmBy = (label: Confirmation) => {
  let i = 0;
  return () => CONFIRMATIONS[label][i++] ?? true;
};
const pushRan = (calls: string[]) => calls.some((call) => call.startsWith("push "));
const MUTATION_ANSWER = (args: string[]): ExecResult =>
  args.some((a) => a.startsWith("query=mutation"))
    ? { code: 0, stdout: "{", stderr: "" }
    : { code: 0, stdout: JSON.stringify({ data: { repository: prState().repo } }), stderr: "" };
const MUTATION_HTTP_FAILURE = (args: string[]): ExecResult =>
  args.some((a) => a.startsWith("query=mutation"))
    ? { code: 1, stderr: "http 500", stdout: "" }
    : { code: 0, stdout: JSON.stringify({ data: { repository: prState().repo } }), stderr: "" };

const PR_CREATIONS: Record<string, PrCreation> = {
  ok: {},
  notDraft: { draft: false },
  notCurrent: { current: () => false },
  becomesStale: {
    current: (() => {
      let i = 0;
      return () => i++ < 1;
    })(),
  },
  changedRepo: {
    state: { repo: repoWith({ defaultBranchRef: { name: "dev", target: { oid: "base" } } }) },
  },
  noTitle: { title: "  " },
  mutationErrors: { mutation: { errors: [{ message: "denied" }] } },
  noPr: { mutation: { createPullRequest: {} } },
  badUrl: { mutation: { createPullRequest: { pullRequest: { number: 3, url: "http://evil/x" } } } },
  noUrl: { mutation: { createPullRequest: { pullRequest: { number: 3 } } } },
  noNumber: {
    mutation: { createPullRequest: { pullRequest: { url: "https://github.com/a/b/pull/1" } } },
  },
  badJson: { state: { gh: MUTATION_ANSWER } },
  mutationCodeFail: { state: { gh: MUTATION_HTTP_FAILURE } },
};

async function pushConfiguredCase(name: string, label: Confirmation | "targetChanges") {
  const calls: string[] = [];
  const git = pushGit(name, calls);
  let headReads = 0;
  const changing: PushGit = async (args) => {
    const answer = await git(args);
    return args[0] === "rev-parse" && args[2] === "HEAD^{commit}" && ++headReads > 1
      ? { code: 0, stdout: `${"d".repeat(40)}\n`, stderr: "" }
      : answer;
  };
  const result =
    label === "targetChanges"
      ? await outcome(() => pushConfigured(changing, () => true))
      : await outcome(() => pushConfigured(git, confirmBy(label)));
  return { result, pushed: pushRan(calls) };
}

async function forcePushConfirmedCase(name: string, label: Confirmation | "staleTarget") {
  const target = await forcePushTarget(pushGit(name));
  const calls: string[] = [];
  const result =
    label === "staleTarget"
      ? await outcome(() =>
          forcePushConfirmed(
            pushGit(name, calls),
            { ...target, expected: "c".repeat(40) },
            () => true,
          ),
        )
      : await outcome(() => forcePushConfirmed(pushGit(name, calls), target, confirmBy(label)));
  return { result, pushed: pushRan(calls) };
}

async function createPrCase(name: string) {
  const { state, current = () => true, title = "T", draft = true, mutation } = PR_CREATIONS[name];
  const base = prState();
  const snapshot: PrSnapshot = await prepareCreatePr(prGit(base, []), prGh(base, []));
  const s = prState(state);
  let mutations = 0;
  const gh = prGh(s, [], mutation);
  const counted: PrGitFn = (args) => {
    if (args.some((a) => a.startsWith("query=mutation"))) mutations++;
    return gh(args);
  };
  const result = await outcome(() =>
    createPr({ snapshot, git: prGit(s, []), gh: counted, current, title, body: "B", draft }),
  );
  return { result, mutated: mutations > 0 };
}

const DETACHED_HEAD = "Cannot push a detached HEAD.";
const NO_CURRENT_BRANCH = "Cannot determine the current branch.";
const NO_PUSH_TARGET = "Cannot determine the push target.";
const NOT_ONE_PUSH_TARGET = "A single configured push target is required.";
const CUSTOM_REFSPEC = "Custom push refspecs are not supported by this panel.";
const UNREADABLE_REFSPEC = "Cannot verify the configured push refspecs.";
const UNREADABLE_PUSH_POLICY = "Cannot verify the push policy.";
const UNSUPPORTED_PUSH_POLICY = "The configured push policy does not select one branch.";
const UNREADABLE_MIRROR = "Cannot verify the remote mirror setting.";
const MIRROR_PUSH = "Mirror pushes are not supported by this panel.";
const UNREADABLE_UPSTREAM = "Cannot verify the branch upstream.";
const MULTIPLE_UPSTREAMS =
  "Branch has multiple upstreams or invalid configuration; push cancelled.";
const NO_PUSH_REMOTE = "Cannot determine the push remote.";
const MULTIPLE_DESTINATIONS =
  "Push remote has multiple destinations or an invalid URL; choose one outside this panel.";
const NO_PUSH_COMMIT = "Cannot determine the commit to push.";
const NO_TRACKING_COMMIT = "Cannot determine the remote-tracking commit for Force Push.";
const PUSH_TARGET_CHANGED = "Push target or branch changed; push cancelled.";
const PUSH_WORKSPACE_CHANGED = "Workspace or host changed; push cancelled.";
const FORCE_WORKSPACE_CHANGED = "Workspace or host changed; Force Push cancelled.";
const FORCE_TARGET_CHANGED =
  "Push target, branch or remote-tracking commit changed; Force Push cancelled.";
const NOT_ONE_UPSTREAM_REMOTE = "Expected one upstream remote.";
const NO_GITHUB_UPSTREAM_BRANCH = "A GitHub upstream branch is required.";
const INVALID_UPSTREAM_URL =
  "The upstream must have one standard GitHub.com URL without credentials.";
const UNPUSHED_COMMIT = "Push the current commit to its GitHub upstream before creating a PR.";
const PR_RESULT_UNKNOWN = "PR result unknown. Check GitHub before retrying.";

const BASE_TARGET = {
  branch: "refs/heads/topic",
  remote: "origin",
  ref: "refs/heads/topic",
  oid: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  destination: "https://u:p@example.com/r.git",
  leaseTracking: "refs/remotes/origin/topic",
};
const BASE_FORCE_TARGET = { ...BASE_TARGET, expected: "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" };
const BASE_SNAPSHOT = {
  branch: "topic",
  oid: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  remote: "origin",
  merge: "refs/heads/topic",
  url: "git@github.com:owner/repo.git",
  repoId: "R",
  name: "owner/repo",
  head: "topic",
  base: "main",
  baseOid: "base",
};

const TARGETS: Record<string, { push: Expected; force: Expected }> = {
  base: { push: { ok: BASE_TARGET }, force: { ok: BASE_FORCE_TARGET } },
  detached: { push: { error: DETACHED_HEAD }, force: { error: DETACHED_HEAD } },
  notBranch: { push: { error: NO_CURRENT_BRANCH }, force: { error: NO_CURRENT_BRANCH } },
  refsFail: { push: { error: NO_PUSH_TARGET }, force: { error: NO_PUSH_TARGET } },
  refsTwo: { push: { error: NOT_ONE_PUSH_TARGET }, force: { error: NOT_ONE_PUSH_TARGET } },
  refsNone: { push: { error: NOT_ONE_PUSH_TARGET }, force: { error: NOT_ONE_PUSH_TARGET } },
  refsEmpty: { push: { error: NOT_ONE_PUSH_TARGET }, force: { error: NOT_ONE_PUSH_TARGET } },
  noPushRefUpstreamSame: {
    push: { ok: { ...BASE_TARGET, ref: "refs/heads/up", leaseTracking: "refs/remotes/origin/up" } },
    force: { error: NO_TRACKING_COMMIT },
  },
  noPushRefUpstreamOther: {
    push: { error: NOT_ONE_PUSH_TARGET },
    force: { error: NOT_ONE_PUSH_TARGET },
  },
  noPushRefTrackingDiffers: {
    push: { error: NOT_ONE_PUSH_TARGET },
    force: { error: NOT_ONE_PUSH_TARGET },
  },
  remoteDot: { push: { error: NOT_ONE_PUSH_TARGET }, force: { error: NOT_ONE_PUSH_TARGET } },
  remoteDash: { push: { error: NOT_ONE_PUSH_TARGET }, force: { error: NOT_ONE_PUSH_TARGET } },
  remoteMissing: { push: { error: NOT_ONE_PUSH_TARGET }, force: { error: NOT_ONE_PUSH_TARGET } },
  refNotBranch: { push: { error: NOT_ONE_PUSH_TARGET }, force: { error: NOT_ONE_PUSH_TARGET } },
  customPush: { push: { error: CUSTOM_REFSPEC }, force: { error: CUSTOM_REFSPEC } },
  customPushUnknown: { push: { error: UNREADABLE_REFSPEC }, force: { error: UNREADABLE_REFSPEC } },
  policyUnknown: {
    push: { error: UNREADABLE_PUSH_POLICY },
    force: { error: UNREADABLE_PUSH_POLICY },
  },
  policyMatching: {
    push: { error: UNSUPPORTED_PUSH_POLICY },
    force: { error: UNSUPPORTED_PUSH_POLICY },
  },
  policyNothing: {
    push: { error: UNSUPPORTED_PUSH_POLICY },
    force: { error: UNSUPPORTED_PUSH_POLICY },
  },
  policySimple: { push: { ok: BASE_TARGET }, force: { ok: BASE_FORCE_TARGET } },
  mirrorUnknown: { push: { error: UNREADABLE_MIRROR }, force: { error: UNREADABLE_MIRROR } },
  mirrorTrue: { push: { error: MIRROR_PUSH }, force: { error: MIRROR_PUSH } },
  mirrorFalse: { push: { ok: BASE_TARGET }, force: { ok: BASE_FORCE_TARGET } },
  upstreamUnknown: { push: { error: UNREADABLE_UPSTREAM }, force: { error: UNREADABLE_UPSTREAM } },
  upstreamEmpty: { push: { error: MULTIPLE_UPSTREAMS }, force: { error: MULTIPLE_UPSTREAMS } },
  upstreamTwo: { push: { error: MULTIPLE_UPSTREAMS }, force: { error: MULTIPLE_UPSTREAMS } },
  upstreamAbsent: { push: { ok: BASE_TARGET }, force: { ok: BASE_FORCE_TARGET } },
  urlFail: { push: { error: NO_PUSH_REMOTE }, force: { error: NO_PUSH_REMOTE } },
  urlEmpty: { push: { error: MULTIPLE_DESTINATIONS }, force: { error: MULTIPLE_DESTINATIONS } },
  urlTwo: { push: { error: MULTIPLE_DESTINATIONS }, force: { error: MULTIPLE_DESTINATIONS } },
  oidFail: { push: { error: NO_PUSH_COMMIT }, force: { error: NO_PUSH_COMMIT } },
  oidBad: { push: { error: NO_PUSH_COMMIT }, force: { error: NO_PUSH_COMMIT } },
  oid64: {
    push: {
      ok: {
        ...BASE_TARGET,
        oid: "cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc",
      },
    },
    force: {
      ok: {
        ...BASE_FORCE_TARGET,
        oid: "cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc",
      },
    },
  },
  trackingNotRemote: {
    push: { ok: { ...BASE_TARGET, leaseTracking: null } },
    force: { error: "A unique remote-tracking branch is required for Force Push." },
  },
  trackedFail: { push: { ok: BASE_TARGET }, force: { error: NO_TRACKING_COMMIT } },
  trackedBad: { push: { ok: BASE_TARGET }, force: { error: NO_TRACKING_COMMIT } },
  pushFails: { push: { ok: BASE_TARGET }, force: { ok: BASE_FORCE_TARGET } },
  pushThrows: { push: { ok: BASE_TARGET }, force: { ok: BASE_FORCE_TARGET } },
  pushThrowsText: { push: { ok: BASE_TARGET }, force: { ok: BASE_FORCE_TARGET } },
};

const PUSH_CONFIGURED: Record<string, [Expected, boolean]> = {
  "base/always": [
    {
      ok: {
        code: 0,
        stdout: "pushed https://example.com/r.git\n",
        stderr: "warn https://example.com/r.git",
      },
    },
    true,
  ],
  "base/secondFalse": [{ error: PUSH_TARGET_CHANGED }, false],
  "base/firstFalse": [{ error: PUSH_WORKSPACE_CHANGED }, false],
  "base/targetChanges": [{ error: PUSH_TARGET_CHANGED }, false],
  "detached/always": [{ error: DETACHED_HEAD }, false],
  "detached/secondFalse": [{ error: DETACHED_HEAD }, false],
  "detached/firstFalse": [{ error: DETACHED_HEAD }, false],
  "detached/targetChanges": [{ error: DETACHED_HEAD }, false],
  "notBranch/always": [{ error: NO_CURRENT_BRANCH }, false],
  "notBranch/secondFalse": [{ error: NO_CURRENT_BRANCH }, false],
  "notBranch/firstFalse": [{ error: NO_CURRENT_BRANCH }, false],
  "notBranch/targetChanges": [{ error: NO_CURRENT_BRANCH }, false],
  "refsFail/always": [{ error: NO_PUSH_TARGET }, false],
  "refsFail/secondFalse": [{ error: NO_PUSH_TARGET }, false],
  "refsFail/firstFalse": [{ error: NO_PUSH_TARGET }, false],
  "refsFail/targetChanges": [{ error: NO_PUSH_TARGET }, false],
  "refsTwo/always": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "refsTwo/secondFalse": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "refsTwo/firstFalse": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "refsTwo/targetChanges": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "refsNone/always": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "refsNone/secondFalse": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "refsNone/firstFalse": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "refsNone/targetChanges": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "refsEmpty/always": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "refsEmpty/secondFalse": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "refsEmpty/firstFalse": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "refsEmpty/targetChanges": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "noPushRefUpstreamSame/always": [
    {
      ok: {
        code: 0,
        stdout: "pushed https://example.com/r.git\n",
        stderr: "warn https://example.com/r.git",
      },
    },
    true,
  ],
  "noPushRefUpstreamSame/secondFalse": [{ error: PUSH_TARGET_CHANGED }, false],
  "noPushRefUpstreamSame/firstFalse": [{ error: PUSH_WORKSPACE_CHANGED }, false],
  "noPushRefUpstreamSame/targetChanges": [{ error: PUSH_TARGET_CHANGED }, false],
  "noPushRefUpstreamOther/always": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "noPushRefUpstreamOther/secondFalse": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "noPushRefUpstreamOther/firstFalse": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "noPushRefUpstreamOther/targetChanges": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "noPushRefTrackingDiffers/always": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "noPushRefTrackingDiffers/secondFalse": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "noPushRefTrackingDiffers/firstFalse": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "noPushRefTrackingDiffers/targetChanges": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "remoteDot/always": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "remoteDot/secondFalse": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "remoteDot/firstFalse": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "remoteDot/targetChanges": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "remoteDash/always": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "remoteDash/secondFalse": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "remoteDash/firstFalse": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "remoteDash/targetChanges": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "remoteMissing/always": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "remoteMissing/secondFalse": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "remoteMissing/firstFalse": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "remoteMissing/targetChanges": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "refNotBranch/always": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "refNotBranch/secondFalse": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "refNotBranch/firstFalse": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "refNotBranch/targetChanges": [{ error: NOT_ONE_PUSH_TARGET }, false],
  "customPush/always": [{ error: CUSTOM_REFSPEC }, false],
  "customPush/secondFalse": [{ error: CUSTOM_REFSPEC }, false],
  "customPush/firstFalse": [{ error: CUSTOM_REFSPEC }, false],
  "customPush/targetChanges": [{ error: CUSTOM_REFSPEC }, false],
  "customPushUnknown/always": [{ error: UNREADABLE_REFSPEC }, false],
  "customPushUnknown/secondFalse": [{ error: UNREADABLE_REFSPEC }, false],
  "customPushUnknown/firstFalse": [{ error: UNREADABLE_REFSPEC }, false],
  "customPushUnknown/targetChanges": [{ error: UNREADABLE_REFSPEC }, false],
  "policyUnknown/always": [{ error: UNREADABLE_PUSH_POLICY }, false],
  "policyUnknown/secondFalse": [{ error: UNREADABLE_PUSH_POLICY }, false],
  "policyUnknown/firstFalse": [{ error: UNREADABLE_PUSH_POLICY }, false],
  "policyUnknown/targetChanges": [{ error: UNREADABLE_PUSH_POLICY }, false],
  "policyMatching/always": [{ error: UNSUPPORTED_PUSH_POLICY }, false],
  "policyMatching/secondFalse": [{ error: UNSUPPORTED_PUSH_POLICY }, false],
  "policyMatching/firstFalse": [{ error: UNSUPPORTED_PUSH_POLICY }, false],
  "policyMatching/targetChanges": [{ error: UNSUPPORTED_PUSH_POLICY }, false],
  "policyNothing/always": [{ error: UNSUPPORTED_PUSH_POLICY }, false],
  "policyNothing/secondFalse": [{ error: UNSUPPORTED_PUSH_POLICY }, false],
  "policyNothing/firstFalse": [{ error: UNSUPPORTED_PUSH_POLICY }, false],
  "policyNothing/targetChanges": [{ error: UNSUPPORTED_PUSH_POLICY }, false],
  "policySimple/always": [
    {
      ok: {
        code: 0,
        stdout: "pushed https://example.com/r.git\n",
        stderr: "warn https://example.com/r.git",
      },
    },
    true,
  ],
  "policySimple/secondFalse": [{ error: PUSH_TARGET_CHANGED }, false],
  "policySimple/firstFalse": [{ error: PUSH_WORKSPACE_CHANGED }, false],
  "policySimple/targetChanges": [{ error: PUSH_TARGET_CHANGED }, false],
  "mirrorUnknown/always": [{ error: UNREADABLE_MIRROR }, false],
  "mirrorUnknown/secondFalse": [{ error: UNREADABLE_MIRROR }, false],
  "mirrorUnknown/firstFalse": [{ error: UNREADABLE_MIRROR }, false],
  "mirrorUnknown/targetChanges": [{ error: UNREADABLE_MIRROR }, false],
  "mirrorTrue/always": [{ error: MIRROR_PUSH }, false],
  "mirrorTrue/secondFalse": [{ error: MIRROR_PUSH }, false],
  "mirrorTrue/firstFalse": [{ error: MIRROR_PUSH }, false],
  "mirrorTrue/targetChanges": [{ error: MIRROR_PUSH }, false],
  "mirrorFalse/always": [
    {
      ok: {
        code: 0,
        stdout: "pushed https://example.com/r.git\n",
        stderr: "warn https://example.com/r.git",
      },
    },
    true,
  ],
  "mirrorFalse/secondFalse": [{ error: PUSH_TARGET_CHANGED }, false],
  "mirrorFalse/firstFalse": [{ error: PUSH_WORKSPACE_CHANGED }, false],
  "mirrorFalse/targetChanges": [{ error: PUSH_TARGET_CHANGED }, false],
  "upstreamUnknown/always": [{ error: UNREADABLE_UPSTREAM }, false],
  "upstreamUnknown/secondFalse": [{ error: UNREADABLE_UPSTREAM }, false],
  "upstreamUnknown/firstFalse": [{ error: UNREADABLE_UPSTREAM }, false],
  "upstreamUnknown/targetChanges": [{ error: UNREADABLE_UPSTREAM }, false],
  "upstreamEmpty/always": [{ error: MULTIPLE_UPSTREAMS }, false],
  "upstreamEmpty/secondFalse": [{ error: MULTIPLE_UPSTREAMS }, false],
  "upstreamEmpty/firstFalse": [{ error: MULTIPLE_UPSTREAMS }, false],
  "upstreamEmpty/targetChanges": [{ error: MULTIPLE_UPSTREAMS }, false],
  "upstreamTwo/always": [{ error: MULTIPLE_UPSTREAMS }, false],
  "upstreamTwo/secondFalse": [{ error: MULTIPLE_UPSTREAMS }, false],
  "upstreamTwo/firstFalse": [{ error: MULTIPLE_UPSTREAMS }, false],
  "upstreamTwo/targetChanges": [{ error: MULTIPLE_UPSTREAMS }, false],
  "upstreamAbsent/always": [
    {
      ok: {
        code: 0,
        stdout: "pushed https://example.com/r.git\n",
        stderr: "warn https://example.com/r.git",
      },
    },
    true,
  ],
  "upstreamAbsent/secondFalse": [{ error: PUSH_TARGET_CHANGED }, false],
  "upstreamAbsent/firstFalse": [{ error: PUSH_WORKSPACE_CHANGED }, false],
  "upstreamAbsent/targetChanges": [{ error: PUSH_TARGET_CHANGED }, false],
  "urlFail/always": [{ error: NO_PUSH_REMOTE }, false],
  "urlFail/secondFalse": [{ error: NO_PUSH_REMOTE }, false],
  "urlFail/firstFalse": [{ error: NO_PUSH_REMOTE }, false],
  "urlFail/targetChanges": [{ error: NO_PUSH_REMOTE }, false],
  "urlEmpty/always": [{ error: MULTIPLE_DESTINATIONS }, false],
  "urlEmpty/secondFalse": [{ error: MULTIPLE_DESTINATIONS }, false],
  "urlEmpty/firstFalse": [{ error: MULTIPLE_DESTINATIONS }, false],
  "urlEmpty/targetChanges": [{ error: MULTIPLE_DESTINATIONS }, false],
  "urlTwo/always": [{ error: MULTIPLE_DESTINATIONS }, false],
  "urlTwo/secondFalse": [{ error: MULTIPLE_DESTINATIONS }, false],
  "urlTwo/firstFalse": [{ error: MULTIPLE_DESTINATIONS }, false],
  "urlTwo/targetChanges": [{ error: MULTIPLE_DESTINATIONS }, false],
  "oidFail/always": [{ error: NO_PUSH_COMMIT }, false],
  "oidFail/secondFalse": [{ error: NO_PUSH_COMMIT }, false],
  "oidFail/firstFalse": [{ error: NO_PUSH_COMMIT }, false],
  "oidFail/targetChanges": [{ error: NO_PUSH_COMMIT }, false],
  "oidBad/always": [{ error: NO_PUSH_COMMIT }, false],
  "oidBad/secondFalse": [{ error: NO_PUSH_COMMIT }, false],
  "oidBad/firstFalse": [{ error: NO_PUSH_COMMIT }, false],
  "oidBad/targetChanges": [{ error: NO_PUSH_COMMIT }, false],
  "oid64/always": [
    {
      ok: {
        code: 0,
        stdout: "pushed https://example.com/r.git\n",
        stderr: "warn https://example.com/r.git",
      },
    },
    true,
  ],
  "oid64/secondFalse": [{ error: PUSH_TARGET_CHANGED }, false],
  "oid64/firstFalse": [{ error: PUSH_WORKSPACE_CHANGED }, false],
  "oid64/targetChanges": [{ error: PUSH_TARGET_CHANGED }, false],
  "trackingNotRemote/always": [
    {
      ok: {
        code: 0,
        stdout: "pushed https://example.com/r.git\n",
        stderr: "warn https://example.com/r.git",
      },
    },
    true,
  ],
  "trackingNotRemote/secondFalse": [{ error: PUSH_TARGET_CHANGED }, false],
  "trackingNotRemote/firstFalse": [{ error: PUSH_WORKSPACE_CHANGED }, false],
  "trackingNotRemote/targetChanges": [{ error: PUSH_TARGET_CHANGED }, false],
  "trackedFail/always": [
    {
      ok: {
        code: 0,
        stdout: "pushed https://example.com/r.git\n",
        stderr: "warn https://example.com/r.git",
      },
    },
    true,
  ],
  "trackedFail/secondFalse": [{ error: PUSH_TARGET_CHANGED }, false],
  "trackedFail/firstFalse": [{ error: PUSH_WORKSPACE_CHANGED }, false],
  "trackedFail/targetChanges": [{ error: PUSH_TARGET_CHANGED }, false],
  "trackedBad/always": [
    {
      ok: {
        code: 0,
        stdout: "pushed https://example.com/r.git\n",
        stderr: "warn https://example.com/r.git",
      },
    },
    true,
  ],
  "trackedBad/secondFalse": [{ error: PUSH_TARGET_CHANGED }, false],
  "trackedBad/firstFalse": [{ error: PUSH_WORKSPACE_CHANGED }, false],
  "trackedBad/targetChanges": [{ error: PUSH_TARGET_CHANGED }, false],
  "pushFails/always": [
    { ok: { code: 1, stdout: "no https://example.com/r.git", stderr: "denied" } },
    true,
  ],
  "pushFails/secondFalse": [{ error: PUSH_TARGET_CHANGED }, false],
  "pushFails/firstFalse": [{ error: PUSH_WORKSPACE_CHANGED }, false],
  "pushFails/targetChanges": [{ error: PUSH_TARGET_CHANGED }, false],
  "pushThrows/always": [{ error: "boom https://example.com/r.git" }, true],
  "pushThrows/secondFalse": [{ error: PUSH_TARGET_CHANGED }, false],
  "pushThrows/firstFalse": [{ error: PUSH_WORKSPACE_CHANGED }, false],
  "pushThrows/targetChanges": [{ error: PUSH_TARGET_CHANGED }, false],
  "pushThrowsText/always": [{ error: "text" }, true],
  "pushThrowsText/secondFalse": [{ error: PUSH_TARGET_CHANGED }, false],
  "pushThrowsText/firstFalse": [{ error: PUSH_WORKSPACE_CHANGED }, false],
  "pushThrowsText/targetChanges": [{ error: PUSH_TARGET_CHANGED }, false],
};

const FORCE_PUSH_CONFIRMED: Record<string, [Expected, boolean]> = {
  "base/always": [{ ok: { code: 0, stdout: "", stderr: "" } }, true],
  "base/firstFalse": [{ error: FORCE_WORKSPACE_CHANGED }, false],
  "base/secondFalse": [{ error: FORCE_TARGET_CHANGED }, false],
  "base/staleTarget": [{ error: FORCE_TARGET_CHANGED }, false],
  "policySimple/always": [{ ok: { code: 0, stdout: "", stderr: "" } }, true],
  "policySimple/firstFalse": [{ error: FORCE_WORKSPACE_CHANGED }, false],
  "policySimple/secondFalse": [{ error: FORCE_TARGET_CHANGED }, false],
  "policySimple/staleTarget": [{ error: FORCE_TARGET_CHANGED }, false],
  "mirrorFalse/always": [{ ok: { code: 0, stdout: "", stderr: "" } }, true],
  "mirrorFalse/firstFalse": [{ error: FORCE_WORKSPACE_CHANGED }, false],
  "mirrorFalse/secondFalse": [{ error: FORCE_TARGET_CHANGED }, false],
  "mirrorFalse/staleTarget": [{ error: FORCE_TARGET_CHANGED }, false],
  "upstreamAbsent/always": [{ ok: { code: 0, stdout: "", stderr: "" } }, true],
  "upstreamAbsent/firstFalse": [{ error: FORCE_WORKSPACE_CHANGED }, false],
  "upstreamAbsent/secondFalse": [{ error: FORCE_TARGET_CHANGED }, false],
  "upstreamAbsent/staleTarget": [{ error: FORCE_TARGET_CHANGED }, false],
  "oid64/always": [{ ok: { code: 0, stdout: "", stderr: "" } }, true],
  "oid64/firstFalse": [{ error: FORCE_WORKSPACE_CHANGED }, false],
  "oid64/secondFalse": [{ error: FORCE_TARGET_CHANGED }, false],
  "oid64/staleTarget": [{ error: FORCE_TARGET_CHANGED }, false],
  "pushFails/always": [{ ok: { code: 0, stdout: "", stderr: "" } }, true],
  "pushFails/firstFalse": [{ error: FORCE_WORKSPACE_CHANGED }, false],
  "pushFails/secondFalse": [{ error: FORCE_TARGET_CHANGED }, false],
  "pushFails/staleTarget": [{ error: FORCE_TARGET_CHANGED }, false],
  "pushThrows/always": [{ ok: { code: 0, stdout: "", stderr: "" } }, true],
  "pushThrows/firstFalse": [{ error: FORCE_WORKSPACE_CHANGED }, false],
  "pushThrows/secondFalse": [{ error: FORCE_TARGET_CHANGED }, false],
  "pushThrows/staleTarget": [{ error: FORCE_TARGET_CHANGED }, false],
  "pushThrowsText/always": [{ ok: { code: 0, stdout: "", stderr: "" } }, true],
  "pushThrowsText/firstFalse": [{ error: FORCE_WORKSPACE_CHANGED }, false],
  "pushThrowsText/secondFalse": [{ error: FORCE_TARGET_CHANGED }, false],
  "pushThrowsText/staleTarget": [{ error: FORCE_TARGET_CHANGED }, false],
};

const PR_PREPARED: Record<string, Expected> = {
  base: { ok: BASE_SNAPSHOT },
  noSymbolic: { error: "Cannot read current branch: bad" },
  notBranch: { error: "A local branch is required." },
  headFail: { error: "Cannot read HEAD: command failed" },
  remoteMissing: { error: "Missing upstream remote: no remote" },
  remoteTwo: { error: NOT_ONE_UPSTREAM_REMOTE },
  remoteNoNul: { error: NOT_ONE_UPSTREAM_REMOTE },
  remoteEmpty: { error: NOT_ONE_UPSTREAM_REMOTE },
  remoteNewline: { error: NOT_ONE_UPSTREAM_REMOTE },
  mergeMissing: { error: "Missing upstream branch: no merge" },
  remoteDot: { error: NO_GITHUB_UPSTREAM_BRANCH },
  remoteDash: { error: NO_GITHUB_UPSTREAM_BRANCH },
  mergeNotBranch: { error: NO_GITHUB_UPSTREAM_BRANCH },
  urlFail: { error: "Cannot read upstream URL: no url" },
  urlTwo: { error: "Multiple upstream URLs are not supported." },
  urlHttps: { ok: { ...BASE_SNAPSHOT, url: "https://github.com/owner/repo" } },
  urlHttpsGit: { ok: { ...BASE_SNAPSHOT, url: "https://github.com/owner/repo.git" } },
  urlCreds: { error: INVALID_UPSTREAM_URL },
  urlOther: { error: INVALID_UPSTREAM_URL },
  urlDotRepo: { error: INVALID_UPSTREAM_URL },
  urlSingleDot: { error: INVALID_UPSTREAM_URL },
  ghFail: { error: "GitHub request failed: gh broke" },
  ghFailStdout: { error: "GitHub request failed: out msg" },
  ghFailNothing: { error: "GitHub request failed: command failed" },
  ghBadJson: { error: "Invalid response from GitHub." },
  ghErrors: { error: "a; b" },
  ghNoData: { error: UNPUSHED_COMMIT },
  ghNullRepo: { error: UNPUSHED_COMMIT },
  noId: { error: UNPUSHED_COMMIT },
  archived: { error: UNPUSHED_COMMIT },
  fork: { error: UNPUSHED_COMMIT },
  nameMismatch: { error: UNPUSHED_COMMIT },
  nameCase: { ok: { ...BASE_SNAPSHOT, name: "Owner/Repo" } },
  noBase: { error: UNPUSHED_COMMIT },
  noBaseOid: { error: UNPUSHED_COMMIT },
  prefix: { error: UNPUSHED_COMMIT },
  refName: { error: UNPUSHED_COMMIT },
  refOid: { error: UNPUSHED_COMMIT },
  refNull: { error: UNPUSHED_COMMIT },
  defaultBranch: { error: "The current branch is the default branch." },
};

const PR_CREATED: Record<string, [Expected, boolean]> = {
  ok: [{ ok: { number: 7, url: "https://github.com/owner/repo/pull/7" } }, true],
  notDraft: [{ ok: { number: 7, url: "https://github.com/owner/repo/pull/7" } }, true],
  notCurrent: [{ error: "Workspace changed; PR creation cancelled." }, false],
  becomesStale: [
    { error: "Branch, repository or default branch changed; open the dialog again." },
    false,
  ],
  changedRepo: [
    { error: "Branch, repository or default branch changed; open the dialog again." },
    false,
  ],
  noTitle: [{ error: "A title is required." }, false],
  mutationErrors: [{ error: PR_RESULT_UNKNOWN }, true],
  noPr: [{ error: PR_RESULT_UNKNOWN }, true],
  badUrl: [{ error: PR_RESULT_UNKNOWN }, true],
  noUrl: [{ error: PR_RESULT_UNKNOWN }, true],
  noNumber: [{ error: PR_RESULT_UNKNOWN }, true],
  badJson: [
    {
      error:
        "PR creation failed or its result is unknown. Check GitHub before retrying. Invalid response from GitHub.",
    },
    true,
  ],
  mutationCodeFail: [
    {
      error:
        "PR creation failed or its result is unknown. Check GitHub before retrying. GitHub request failed: http 500",
    },
    true,
  ],
};

const PUSH_LABELS = ["always", "secondFalse", "firstFalse", "targetChanges"] as const;
const FORCE_LABELS = ["always", "firstFalse", "secondFalse", "staleTarget"] as const;

test("every scenario has an explicit expectation", () => {
  const mutations = Object.keys(MUTATIONS);
  assert.deepEqual(Object.keys(TARGETS), mutations);
  assert.deepEqual(
    Object.keys(PUSH_CONFIGURED),
    mutations.flatMap((name) => PUSH_LABELS.map((label) => `${name}/${label}`)),
  );
  assert.deepEqual(
    Object.keys(FORCE_PUSH_CONFIRMED),
    mutations
      .filter((name) => "ok" in TARGETS[name].force)
      .flatMap((name) => FORCE_LABELS.map((label) => `${name}/${label}`)),
  );
  assert.deepEqual(Object.keys(PR_PREPARED), Object.keys(PR_CASES));
  assert.deepEqual(Object.keys(PR_CREATED), Object.keys(PR_CREATIONS));
});

test.each(Object.entries(TARGETS))("push target: %s", async (name, { push, force }) => {
  assert.deepEqual(await outcome(() => resolvePushTarget(pushGit(name))), push);
  assert.deepEqual(await outcome(() => forcePushTarget(pushGit(name))), force);
});

test.each(Object.entries(PUSH_CONFIGURED))("configured push: %s", async (key, [result, pushed]) => {
  const [name, label] = key.split("/") as [string, (typeof PUSH_LABELS)[number]];
  assert.deepEqual(await pushConfiguredCase(name, label), { result, pushed });
});

test.each(Object.entries(FORCE_PUSH_CONFIRMED))(
  "confirmed force push: %s",
  async (key, [result, pushed]) => {
    const [name, label] = key.split("/") as [string, (typeof FORCE_LABELS)[number]];
    assert.deepEqual(await forcePushConfirmedCase(name, label), { result, pushed });
  },
);

test.each(Object.entries(PR_CASES))("PR preparation: %s", async (name, patch) => {
  const s = prState(patch);
  assert.deepEqual(
    await outcome(() => prepareCreatePr(prGit(s, []), prGh(s, []))),
    PR_PREPARED[name],
  );
});

test.each(Object.entries(PR_CREATED))("PR creation: %s", async (name, [result, mutated]) => {
  assert.deepEqual(await createPrCase(name), { result, mutated });
});

test.each([
  ["https://user:secret@example.invalid/repo?token=1#f", "https://example.invalid/repo"],
  ["user:pw@host:repo", "host:repo"],
  ["/tmp/a@b", "/tmp/a@b"],
  ["ssh://git@host/x", "ssh://host/x"],
  ["plain", "plain"],
])("push destination %s is displayed as %s", (destination, shown) => {
  assert.equal(displayPushDestination(destination), shown);
});

test.each([
  ["x https://a:b@h/p?q=1 y", "https://a:b@h/p?q=1", "x https://h/p y"],
  [undefined, "d", ""],
  [null, "", ""],
  [42, "42", "42"],
])("push output %s is redacted", (output, destination, redacted) => {
  assert.equal(redactPushOutput(output, destination), redacted);
});

test("push arguments never follow tags or recurse into submodules", () => {
  assert.deepEqual(pushArgs({ remote: "origin", ref: "refs/heads/t", oid: OID }), [
    "push",
    "--no-follow-tags",
    "--recurse-submodules=no",
    "--",
    "origin",
    `${OID}:refs/heads/t`,
  ]);
});

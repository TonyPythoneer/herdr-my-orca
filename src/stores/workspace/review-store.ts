import {
  PULL_REQUEST__FOUND_CACHE_TTL_MS,
  PULL_REQUEST__NO_REVIEW_REFRESH_INTERVAL_MS,
  PULL_REQUEST__MAX_INFLIGHT_LOOKUPS_COUNT,
  PULL_REQUEST__LOOKUP_PAGE_SIZE_COUNT,
  PULL_REQUEST__MAX_CACHE_ENTRIES_COUNT,
} from "../../config/system-settings/git-review-policy.js";
import { shared, setShared } from "herdr";

export type ReviewData = Record<string, unknown> | null;
export type ReviewEntry = { data?: ReviewData; at?: number };
export type ReviewCache = Record<string, ReviewEntry>;

const CACHE_KEY = "pr.cache.v2";
const ACTIVE_KEY = "pr.active.v1";
const KEY_SEPARATOR = "::";

function isReviewCacheRecord(value: unknown): value is ReviewCache {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function reviewKey(repo: string, branch: string): string {
  return `${repo}${KEY_SEPARATOR}${branch}`;
}

export function isReviewFresh(entry: ReviewEntry | null | undefined, now = Date.now()): boolean {
  if (!entry || typeof entry.at !== "number") return false;
  if (entry.data && (entry.data.title === undefined || entry.data.checksStatus === undefined))
    return false;
  const ttl = entry.data
    ? PULL_REQUEST__FOUND_CACHE_TTL_MS
    : PULL_REQUEST__NO_REVIEW_REFRESH_INTERVAL_MS;
  return now - entry.at < ttl;
}

export function loadReviewCache(): ReviewCache {
  const sh = shared(CACHE_KEY);
  if (isReviewCacheRecord(sh)) return { ...sh };
  try {
    const v = localStorage.getItem(CACHE_KEY);
    return v ? (JSON.parse(v) as ReviewCache) : {};
  } catch {
    return {};
  }
}

export function saveReviewCache(cache: ReviewCache): void {
  const keys = Object.keys(cache);
  if (keys.length > PULL_REQUEST__MAX_CACHE_ENTRIES_COUNT) {
    const active = shared(ACTIVE_KEY);
    const protectedKeys = new Set<unknown>(Array.isArray(active) ? active : []);
    const now = Date.now();
    keys
      .filter((k) => !protectedKeys.has(k) && !isReviewFresh(cache[k], now))
      .map((k) => ({
        k,
        at: cache[k] && typeof cache[k].at === "number" ? cache[k].at : 0,
      }))
      .sort((a, b) => a.at - b.at)
      .slice(0, keys.length - PULL_REQUEST__MAX_CACHE_ENTRIES_COUNT)
      .forEach(({ k }) => {
        delete cache[k];
      });
  }
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {}
  setShared(CACHE_KEY, cache);
}

export function recordReview(repo: string, branch: string, data: ReviewData): ReviewCache {
  const key = reviewKey(repo, branch);
  const cache = loadReviewCache();
  cache[key] = { data, at: Date.now() };
  saveReviewCache(cache);
  return cache;
}

export function invalidateReview(repo: string, branch?: string | null): ReviewCache {
  const cache = loadReviewCache();
  if (branch) {
    delete cache[reviewKey(repo, branch)];
  } else {
    const prefix = `${repo}${KEY_SEPARATOR}`;
    for (const k of Object.keys(cache)) {
      if (k.startsWith(prefix)) delete cache[k];
    }
  }
  saveReviewCache(cache);
  return cache;
}

export {
  PULL_REQUEST__FOUND_CACHE_TTL_MS as FOUND_REVIEW_TTL_MS,
  PULL_REQUEST__NO_REVIEW_REFRESH_INTERVAL_MS as NO_REVIEW_REFRESH_INTERVAL_MS,
  PULL_REQUEST__MAX_INFLIGHT_LOOKUPS_COUNT as MAX_INFLIGHT_PR_LOOKUPS,
  PULL_REQUEST__LOOKUP_PAGE_SIZE_COUNT as BRANCH_PR_LOOKUP_PAGE_SIZE,
};

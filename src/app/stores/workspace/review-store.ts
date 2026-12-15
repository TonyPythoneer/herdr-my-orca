import {
  PULL_REQUEST__FOUND_CACHE_TTL_MS,
  PULL_REQUEST__NO_REVIEW_REFRESH_INTERVAL_MS,
  PULL_REQUEST__MAX_INFLIGHT_LOOKUPS_COUNT,
  PULL_REQUEST__LOOKUP_PAGE_SIZE_COUNT,
  PULL_REQUEST__MAX_CACHE_ENTRIES_COUNT,
} from "@/settings/system-settings/git-review-policy";
import { shared } from "herdr";
import { defineState, type SharedState } from "@/app/stores/shared-state";

export type ReviewData = Record<string, unknown> | null;
export type ReviewEntry = { data?: ReviewData; at?: number };
export type ReviewCache = Record<string, ReviewEntry>;

export const EMPTY_PR_CACHE: ReviewCache = {};

export const prCacheState: SharedState<ReviewCache> = defineState("pr.cache.v2", {
  init: () => EMPTY_PR_CACHE,
  parse: (raw) => (typeof raw === "object" && raw !== null ? (raw as ReviewCache) : undefined),
});

export const prActiveState: SharedState<string[]> = defineState("pr.active.v1", {
  init: () => [],
  parse: (raw) =>
    Array.isArray(raw) && raw.every((item): item is string => typeof item === "string")
      ? raw
      : undefined,
});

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
  const sh = shared(prCacheState.key);
  if (isReviewCacheRecord(sh)) return { ...sh };
  try {
    const v = localStorage.getItem(prCacheState.key);
    return v ? (JSON.parse(v) as ReviewCache) : {};
  } catch {
    return {};
  }
}

export function saveReviewCache(cache: ReviewCache): void {
  const keys = Object.keys(cache);
  if (keys.length > PULL_REQUEST__MAX_CACHE_ENTRIES_COUNT) {
    const active = shared(prActiveState.key);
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
    localStorage.setItem(prCacheState.key, JSON.stringify(cache));
  } catch {}
  prCacheState.set(cache);
}

export {
  PULL_REQUEST__FOUND_CACHE_TTL_MS as FOUND_REVIEW_TTL_MS,
  PULL_REQUEST__NO_REVIEW_REFRESH_INTERVAL_MS as NO_REVIEW_REFRESH_INTERVAL_MS,
  PULL_REQUEST__MAX_INFLIGHT_LOOKUPS_COUNT as MAX_INFLIGHT_PR_LOOKUPS,
  PULL_REQUEST__LOOKUP_PAGE_SIZE_COUNT as BRANCH_PR_LOOKUP_PAGE_SIZE,
};

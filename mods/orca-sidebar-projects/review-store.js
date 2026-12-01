import { PULL_REQUEST__FOUND_CACHE_TTL_MS, PULL_REQUEST__LOOKUP_PAGE_SIZE_COUNT, PULL_REQUEST__MAX_CACHE_ENTRIES_COUNT, PULL_REQUEST__MAX_INFLIGHT_LOOKUPS_COUNT, PULL_REQUEST__NO_REVIEW_REFRESH_INTERVAL_MS } from "./git-review-policy.js";
import { setShared, shared } from "herdr";

                                              
const CACHE_KEY = "pr.cache.v2";
const ACTIVE_KEY = "pr.active.v1";
const KEY_SEPARATOR = "::";
function isReviewCacheRecord(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
function reviewKey(repo, branch) {
	return `${repo}${KEY_SEPARATOR}${branch}`;
}
function isReviewFresh(entry, now = Date.now()) {
	if (!entry || typeof entry.at !== "number") return false;
	if (entry.data && entry.data.title === void 0) return false;
	const ttl = entry.data ? PULL_REQUEST__FOUND_CACHE_TTL_MS : PULL_REQUEST__NO_REVIEW_REFRESH_INTERVAL_MS;
	return now - entry.at < ttl;
}
function loadReviewCache() {
	const sh = shared(CACHE_KEY);
	if (isReviewCacheRecord(sh)) return { ...sh };
	try {
		const v = localStorage.getItem(CACHE_KEY);
		return v ? JSON.parse(v) : {};
	} catch {
		return {};
	}
}
function saveReviewCache(cache) {
	const keys = Object.keys(cache);
	if (keys.length > 200) {
		const active = shared(ACTIVE_KEY);
		const protectedKeys = new Set(Array.isArray(active) ? active : []);
		const now = Date.now();
		keys.filter((k) => !protectedKeys.has(k) && !isReviewFresh(cache[k], now)).map((k) => ({
			k,
			at: cache[k] && typeof cache[k].at === "number" ? cache[k].at : 0
		})).sort((a, b) => a.at - b.at).slice(0, keys.length - 200).forEach(({ k }) => {
			delete cache[k];
		});
	}
	try {
		localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
	} catch {}
	setShared(CACHE_KEY, cache);
}
function recordReview(repo, branch, data) {
	const key = reviewKey(repo, branch);
	const cache = loadReviewCache();
	cache[key] = {
		data,
		at: Date.now()
	};
	saveReviewCache(cache);
	return cache;
}
function invalidateReview(repo, branch) {
	const cache = loadReviewCache();
	if (branch) delete cache[reviewKey(repo, branch)];
	else {
		const prefix = `${repo}${KEY_SEPARATOR}`;
		for (const k of Object.keys(cache)) if (k.startsWith(prefix)) delete cache[k];
	}
	saveReviewCache(cache);
	return cache;
}

export { PULL_REQUEST__LOOKUP_PAGE_SIZE_COUNT as BRANCH_PR_LOOKUP_PAGE_SIZE, PULL_REQUEST__FOUND_CACHE_TTL_MS as FOUND_REVIEW_TTL_MS, PULL_REQUEST__MAX_INFLIGHT_LOOKUPS_COUNT as MAX_INFLIGHT_PR_LOOKUPS, PULL_REQUEST__NO_REVIEW_REFRESH_INTERVAL_MS as NO_REVIEW_REFRESH_INTERVAL_MS, invalidateReview, isReviewFresh, loadReviewCache, recordReview, reviewKey, saveReviewCache };

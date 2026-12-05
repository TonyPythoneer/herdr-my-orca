import { FILES__SEARCH_DEBOUNCE_MS } from "../../../../config/system-settings/files-policy.js";
import { InputState } from "gpui-base";
import type { Context as UiContext, Task } from "gpui-kit";
import {
  searchResults,
  splitGlobs,
  type SearchResults,
} from "../../../../apis/system/files/text-search.js";
import { searchWorkspaceText } from "../../../../apis/system/files/workspace-files.js";

type SearchRuntime = {
  root: string | null;
  on: string | null;
  isCurrent: () => boolean;
};

export class ContentSearch {
  query!: ReturnType<typeof InputState.new>;
  include!: ReturnType<typeof InputState.new>;
  exclude!: ReturnType<typeof InputState.new>;
  hits: SearchResults | null = null;
  error: string | null = null;
  searching = false;
  collapsed = new Set<string>();
  caseSensitive = false;
  wholeWord = false;
  useRegex = false;
  filtersOpen = false;
  focused = false;
  private timer: Task | null = null;
  private generation = 0;
  private onChange: (cx: UiContext) => void = () => undefined;

  init(onChange: (cx: UiContext) => void): void {
    this.onChange = onChange;
    this.query = InputState.new({ placeholder: "Search" });
    this.include = InputState.new({ placeholder: "e.g. *.ts, src/**" });
    this.exclude = InputState.new({ placeholder: "e.g. *.min.js, dist/**" });
    this.query.on("change", (_event, cx) => onChange(cx));
    this.query.on("focus", (_event, cx) => {
      this.focused = true;
      cx.notify();
    });
    this.query.on("blur", (_event, cx) => {
      this.focused = false;
      cx.notify();
    });
    this.include.on("change", (_event, cx) => onChange(cx));
    this.exclude.on("change", (_event, cx) => onChange(cx));
  }

  resetForWorkspace(): void {
    this.invalidatePendingSearch();
    this.caseSensitive = false;
    this.wholeWord = false;
    this.useRegex = false;
    this.include.set_value("");
    this.exclude.set_value("");
    this.filtersOpen = false;
    this.hits = null;
    this.error = null;
    this.searching = false;
    this.collapsed = new Set();
  }

  close(): void {
    this.invalidatePendingSearch();
  }

  clear(cx: UiContext): void {
    this.query.set_value("");
    this.requestRerun(cx);
    cx.notify();
  }

  requestRerun(cx: UiContext): void {
    this.onChange(cx);
  }

  rerun(cx: UiContext, runtime: SearchRuntime): void {
    const query = this.query.value().trim();
    const generation = ++this.generation;
    this.timer?.cancel();
    this.error = null;

    if (!query) {
      this.timer = null;
      this.hits = null;
      this.searching = false;
      this.collapsed = new Set();
      cx.notify();
      return;
    }

    this.searching = true;
    cx.notify();
    this.timer = cx.timer.after(FILES__SEARCH_DEBOUNCE_MS, (timerCx) => {
      this.timer = null;
      timerCx.spawn(async (taskCx) => {
        if (generation !== this.generation || !runtime.isCurrent()) return;
        const result = await this.search(query, runtime.root, runtime.on).then(
          (hits) => ({ hits, error: null }),
          (error: unknown) => ({
            hits: null,
            error: error instanceof Error ? error.message : String(error),
          }),
        );
        if (generation !== this.generation || !runtime.isCurrent()) return;
        this.hits = result.hits;
        this.error = result.error;
        this.searching = false;
        taskCx.notify();
      });
    });
  }

  private async search(
    query: string,
    root: string | null,
    on: string | null,
  ): Promise<SearchResults> {
    if (!query) return searchResults("");
    if (!root) throw new Error("Select a workspace to search its files.");

    const args: string[] = [];
    if (!this.caseSensitive) args.push("--ignore-case");
    if (this.wholeWord) args.push("--word-regexp");
    if (!this.useRegex) args.push("--fixed-strings");
    for (const pattern of splitGlobs(this.include.value())) args.push("--glob", pattern);
    for (const pattern of splitGlobs(this.exclude.value())) args.push("--glob", `!${pattern}`);
    args.push("--", query, ".");
    return searchResults(await searchWorkspaceText(args, root, on));
  }

  private invalidatePendingSearch(): void {
    this.generation += 1;
    this.timer?.cancel();
    this.timer = null;
  }
}

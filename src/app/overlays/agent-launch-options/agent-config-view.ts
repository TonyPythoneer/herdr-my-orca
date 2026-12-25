import { HERDR__COMMAND_ID } from "@/settings/definitions/herdr-commands";
import { MOD__FILES_ID, MOD__HEADER_ID } from "@/settings/definitions/mod-ids";
import { KEYBOARD__ESCAPE_KEY } from "@/settings/system-settings/keyboard";
import {
  LAYOUT__MAIN_CONTENT_ID,
  LAYOUT__MODEL_PROVIDERS_PAGE_ID,
  LAYOUT__TERMINAL_PAGE_ID,
} from "@/settings/definitions/layout-ids";
import { selectModelAndEffort, type ValueState } from "@/app/services/agent/model-selection";
import {
  styleDir,
  isValidOutputStyleName,
  listCustomOutputStyles,
  ensureOutputStyleFile,
} from "@/app/services/agent/output-style";
import { errorText } from "@/app/models/agent-settings";
import { readManagerSettings, withHerdrEnvArgv } from "@/app/services/agent/manager-config";
import {
  errorMessage,
  formatJson,
  describeJsonError,
  normalizeJson,
  validateJsonText,
} from "@/app/services/agent/option-json";
import { buildLaunchCommand, type LaunchResult } from "@/app/services/provider/model-gateway";
import {
  BUILTIN_STYLES,
  NEW_STYLE,
  MODEL_CATALOG__SCHEMA_VERSION,
} from "@/settings/definitions/agent-launch-storage";
import { STYLE_NAME_INPUT__MOUNT_DELAY_MS } from "@/settings/ui-settings/agent-launch-options";
import {
  AGENT_LAUNCH_OPTIONS__EFFORT_BAR_SLIDE_MS,
  AGENT_LAUNCH_OPTIONS__EFFORT_BAR_SLIDE_STEP_MS,
} from "@/settings/ui-settings/agent-launch-effort-bar";
import { effortBarSegments, effortPointPx } from "@/app/overlays/agent-launch-options/effort-bar";
import {
  catalogModelsEqual,
  defaultCatalogModels,
  discoverModelCatalog,
  fetchAgentCLIModels,
  type CatalogEntry,
  type CatalogModel,
  modelListErrorMessage,
} from "@/app/stores/provider/model-catalog";
import {
  getProviderRecords,
  refreshProviderRecords,
  rememberProviderSelectedModel,
} from "@/app/stores/provider/provider-records";
import {
  mergeAgentFields,
  mergeLaunchPreset,
  parseLoadedAgentConfiguration,
  readSavedSettingsText,
  type SavedAgentState,
  rememberModelVariant,
  enqueueSettingsWrite,
  setCatalogEntry,
} from "@/app/services/agent/agent-configuration";
import type { Context, KeyEvent, MouseButtonEvent, ViewClass } from "gpui-kit";
import { defineModel, defineTextareaModel, type Model } from "@/app/runtime/model";
import { VirtualListScrollHandle } from "gpui-base";
import { checking, props, closeOverlay, settings, spaces } from "herdr";
import {
  agentLaunchOptionsState,
  agentModelSeedsState,
  agentOpenState,
  newTabMenuBoundsState,
} from "@/app/stores/agents/agent-manager-state";
import { run } from "@/app/apis/native/herdr/core-routing";
import { type ModelInfo } from "@/app/apis/providers/model-provider";
import type { EditorState } from "@/app/overlays/agent-launch-options/option-editor";
import {
  classifyCatalogModels,
  filterModelsBySearch,
  modelListClick,
  modelListRows,
  pressOnFavoriteToggle,
  pressOnVisibilityToggle,
  type ModelClassification,
  type ModelListOptions,
} from "@/app/overlays/agent-launch-options/model-list";
import { AGENT_LAUNCH_OPTIONS__MODEL_SEARCH_INPUT_ID } from "@/settings/definitions/ui-ids/agent-launch-options-ids";
import { AGENT_SETTINGS__MODEL_SEARCH_INPUT_ID } from "@/settings/definitions/ui-ids/agent-settings-ids";
import {
  agentConfigViewParts,
  launchSpace,
  type AgentConfigViewParts,
} from "@/app/overlays/agent-launch-options/agent-config-view-parts";
import {
  agentConfigShellParts,
  type AgentConfigShellParts,
} from "@/app/overlays/agent-launch-options/agent-config-view-shell";
import {
  loadAgentConfiguration,
  type ConfigurationLoadSteps,
} from "@/app/services/agent/configuration-loading";
import {
  SPECS,
  defaultValues,
  pickModel,
  presetOf,
  readGroup,
  readValues,
  reconcileProviderId,
  buildCommandPreviewSignature,
  isFastModeAvailable,
  getAvailableModelsForSource,
  getSelectedModel,
  agentDisabledMessage,
  openAgentTab,
  type AgentSpec,
  type OptionSpec,
} from "@/app/services/agent/agent-launch";

type AgentKey = keyof typeof SPECS;
export type GroupOption = OptionSpec & { groups: Array<{ id: string; label: string }> };
const ACTIVE_PROVIDER_GROUP_OPTION: GroupOption = {
  type: "model",
  label: "MODEL",
  groups: [
    { id: "all", label: "All" },
    { id: "free", label: "Free" },
    { id: "paid", label: "Paid" },
  ],
};
export type PreviewCommand = {
  argv: string[];
  format: (argv: string[]) => string;
  copy: (command: string, cx: Context) => void;
  enabled?: boolean;
};
type JsonRecord = Record<string, unknown>;
export type AgentSettingsContext = {
  key?: string;
  name?: string;
  argv?: string[];
  space?: string;
  machine?: string | null;
  folder?: string;
  overlay?: string;
  menu?: string;
  icon?: string | null;
  tint?: boolean;
  launchNow?: boolean;
  herdrEnv?: boolean;
};
type ProviderRecord = JsonRecord & {
  name?: string;
  host: string;
  apiKey?: string;
  iconPath?: string;
  models?: string[];
  modelInfo?: Record<string, ModelInfo>;
  selectedModel?: Partial<Record<AgentKey, string>>;
};
type PreviewResult = { argv?: string[]; error?: string };

function contextFromProps(value: unknown): AgentSettingsContext | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as AgentSettingsContext;
  return typeof record.key === "string" && record.key ? record : null;
}

export class AgentConfigCore {
  declare settingsContext: AgentSettingsContext | undefined;
  declare openProps: AgentSettingsContext;
  declare pendingProps: AgentSettingsContext | null;
  declare initCx: Context | undefined;
  declare reinitScheduled: boolean;
  declare loadGeneration: number;
  declare savedApplied: boolean;
  declare key: AgentKey;
  declare spec: AgentSpec;
  declare values: ValueState;
  declare _models: CatalogModel[] | null;
  declare activeModelsCache: { inputs: unknown[]; models: CatalogModel[] | null } | undefined;
  declare modelClassification: ModelClassification;
  declare cliModelClassification: ModelClassification;
  declare modelsFromSeed: boolean;
  declare error: string;
  declare hidden: Set<string>;
  declare favorites: Set<string>;
  declare modelSearch: string;
  declare modelSearchInput: Model;
  declare modelGroup: string | null | undefined;
  declare modelGroupBeforeProvider: string | null | undefined;
  declare modelGroupStashed: boolean;
  declare showHidden: boolean;
  declare modelListScroll: VirtualListScrollHandle;
  declare modelListPressOnVisibility: boolean;
  declare modelListPressOnFavorite: boolean;
  declare effortTrackWidthPx: number;
  declare effortSlidePx: number | null;
  declare effortSlideToken: number;
  declare collapsedAdvanced: boolean;
  declare snapshot: string | null;
  declare open: string | null;
  declare providers: Record<string, ProviderRecord>;
  declare providerId: string;
  declare cliModel: string | null;
  declare fast: boolean;
  declare hotTip: string | null;
  declare styles: string[];
  declare naming: boolean;
  declare nameFocused: boolean;
  declare nameError: boolean;
  declare styleInput: Model;
  declare editors: Record<string, EditorState>;
  declare launched: boolean;
  declare launching: boolean;
  declare refreshing: boolean;
  declare saving: Promise<void> | null;
  declare savingProvider: Promise<void> | null;
  declare settingsLoaded: boolean;
  declare settingsSaveError: string | null;
  declare previewKey: string | null;
  declare commandPreviewGeneration: number;
  declare previewResult: PreviewResult | null;
  declare closed: boolean;

  context(): AgentSettingsContext {
    if (this.settingsContext) return this.settingsContext;
    if (this.openProps?.key) return this.openProps;
    return props() ?? {};
  }

  update(nextProps: unknown): void {
    if (this.settingsContext || this.closed) return;
    const incoming = contextFromProps(nextProps);
    if (!incoming) return;
    if (incoming.key === this.key && !this.pendingProps) {
      this.openProps = incoming;
      if (incoming.launchNow) this.scheduleLaunchIfAsked();
      return;
    }
    this.beginAgentSwitch(incoming);
  }

  beginAgentSwitch(incoming: AgentSettingsContext): void {
    this.pendingProps = incoming;
    this.models = null;
    this.modelsFromSeed = false;
    this.error = "";
    this.open = null;
    this.scheduleReinit();
  }

  scheduleLaunchIfAsked(): void {
    const cx = this.initCx;
    if (!cx || typeof cx.spawn !== "function") return;
    cx.spawn((taskCx) => {
      if (this.closed || this.settingsContext) return;
      this.launchIfAsked(taskCx);
    });
  }

  scheduleReinit(): void {
    if (this.reinitScheduled || this.closed || this.settingsContext) return;
    const cx = this.initCx;
    if (!cx || typeof cx.spawn !== "function") return;
    this.reinitScheduled = true;
    cx.spawn(async (taskCx) => {
      this.reinitScheduled = false;
      if (this.closed || !this.pendingProps) return;
      const next = this.pendingProps;
      this.pendingProps = null;
      this.resetAgent(next, taskCx);
      taskCx.notify();
      await this.loadSavedConfiguration(taskCx);
    });
  }

  scheduleAgentFromProps(): void {
    if (this.settingsContext || this.closed) return;
    const incoming = this.pendingProps ?? contextFromProps(props());
    if (!incoming?.key) {
      this.pendingProps = null;
      return;
    }
    if (incoming.key === this.key && !this.pendingProps) {
      this.openProps = incoming;
      if (incoming.launchNow) this.scheduleLaunchIfAsked();
      return;
    }
    this.beginAgentSwitch(incoming);
  }

  close(): void {
    this.closed = true;
    this.pendingProps = null;
    this.reinitScheduled = false;
    this.initCx = undefined;
    this.styleInput?.release();
    this.modelSearchInput?.release();
    this.releaseEditors();
  }

  releaseEditors(): void {
    for (const editor of Object.values(this.editors ?? {})) editor.input.release();
  }

  init(_props: unknown, cx: Context): void {
    this.resetAgent(_props, cx);
    if (checking()) return;
    cx.spawn((taskCx) => this.loadSavedConfiguration(taskCx));
  }

  resetAgent(_props: unknown, cx: Context): void {
    this.closed = false;
    this.initCx = cx;
    this.reinitScheduled = false;
    this.loadGeneration = (this.loadGeneration ?? 0) + 1;
    this.savedApplied = false;
    this.openProps = contextFromProps(_props) ?? {};
    this.pendingProps = null;
    this.key = (this.context().key ?? "claude") as AgentKey;
    this.spec = SPECS[this.key];
    this.values = { ...defaultValues(this.spec), model: null, effort: null };
    this.models = null;
    this.modelsFromSeed = false;
    this.error = "";
    this.hidden = new Set();
    this.favorites = new Set();
    this.modelSearch = "";
    this.modelListScroll ??= VirtualListScrollHandle.new();
    this.setupModelSearchInput();
    this.providerId = "none";
    this.refreshActiveClassification();
    this.modelGroup = this.groupOption()?.group ?? null;
    this.modelGroupStashed = false;
    this.modelGroupBeforeProvider = undefined;
    this.showHidden = false;
    this.modelListPressOnVisibility = false;
    this.modelListPressOnFavorite = false;
    this.scrollModelListToTop();
    this.effortTrackWidthPx = 0;
    this.effortSlidePx = null;
    this.effortSlideToken = (this.effortSlideToken ?? 0) + 1;
    this.collapsedAdvanced = true;
    this.snapshot = this.snapshot ?? null;
    this.open = null;
    this.launched = false;
    this.launching = false;
    this.refreshing = false;
    this.settingsLoaded = false;
    this.settingsSaveError = null;
    this.previewKey = null;
    this.previewResult = null;
    this.commandPreviewGeneration = (this.commandPreviewGeneration ?? 0) + 1;

    this.providers = {};
    this.cliModel = null;

    this.fast = false;
    this.hotTip = null;

    this.styles = BUILTIN_STYLES;
    this.naming = false;
    this.nameFocused = false;
    this.nameError = false;
    this.setupStyleInput();
    this.setupEditors();
    this.seedModels();
  }

  seedModels(): void {
    const seed = agentModelSeedsState.get()[this.key];
    if (seed?.models.length) {
      this.models = seed.models;
      this.modelsFromSeed = true;
      if (seed.model != null)
        this.choose(pickModel(seed.models, seed.model), seed.effort ?? undefined);
      return;
    }
    this.models = defaultCatalogModels(this.spec);
    this.modelsFromSeed = this.models !== null;
  }

  rememberModelSeed(): void {
    if (!this.models?.length) return;
    agentModelSeedsState.set({
      ...agentModelSeedsState.get(),
      [this.key]: {
        models: this.models,
        model: this.model,
        effort: typeof this.effort === "string" ? this.effort : null,
      },
    });
  }

  setupStyleInput(): void {
    this.styleInput?.release();
    try {
      this.styleInput = defineModel({
        placeholder: "style name",
        onUpdateValue: () => {
          this.nameError = false;
        },
        onSubmit: (_value, eventCx) => this.createOutputStyle(eventCx),
        onFocus: () => {
          this.nameFocused = true;
        },
        onBlur: (_cx) => {
          if (this.nameFocused) this.cancelOutputStyleCreation(_cx);
        },
      });
    } catch {
      this.styleInput = undefined as unknown as Model;
    }
  }

  setupModelSearchInput(): void {
    this.modelSearchInput?.release();
    try {
      this.modelSearchInput = defineModel({
        placeholder: "Search models",
        onUpdateValue: (value) => {
          this.modelSearch = value;
          this.scrollModelListToTop();
        },
        onSubmit: (_value, cx) => {
          cx.stop_propagation();
        },
      });
    } catch {
      this.modelSearchInput = undefined as unknown as Model;
    }
  }

  ensureModelSearchInput(): Model {
    if (!this.modelSearchInput) this.setupModelSearchInput();
    return this.modelSearchInput;
  }

  clearModelSearch(cx: Context): void {
    this.modelSearch = "";
    this.modelSearchInput?.set("");
    this.scrollModelListToTop();
    cx.notify();
    cx.stop_propagation();
  }

  scrollModelListToTop(): void {
    this.modelListScroll.scroll_to_item(0);
  }

  pressModelList(event: MouseButtonEvent): void {
    const zoom = Number(settings()?.zoom) || 1;
    this.modelListPressOnVisibility = pressOnVisibilityToggle(event, zoom);
    this.modelListPressOnFavorite = pressOnFavoriteToggle(event, zoom);
  }

  clickModelListItem(key: string, cx: Context): void {
    const rows = modelListRows(this.allShownModels(), this.hidden, this.showHidden, this.favorites);
    const click = modelListClick(
      rows,
      key,
      this.modelListPressOnVisibility,
      this.modelListPressOnFavorite,
    );
    this.modelListPressOnVisibility = false;
    this.modelListPressOnFavorite = false;
    if (click?.kind === "select") {
      this.choose(click.model, this.effort);
      this.open = null;
      this.persistModelSelectionAndVisibility();
    }
    if (click?.kind === "toggleVisibility") this.toggleModelVisibility(click.model.id);
    if (click?.kind === "toggleFavorite") this.toggleModelFavorite(click.model.id);
    if (click?.kind === "toggleHidden") this.showHidden = !this.showHidden;
    cx.notify();
  }

  measureEffortTrack(size: { width: number }, cx: Context): void {
    if (!size.width || size.width === this.effortTrackWidthPx) return;
    this.effortTrackWidthPx = size.width;
    cx.notify();
  }

  effortStopPx(effort: string | null | undefined, widthPx: number): number | null {
    const selected = effortBarSegments(this.current()?.efforts ?? [], effort).find(
      (segment) => segment.selected,
    );
    if (!selected || selected.solo) return null;
    return effortPointPx(selected.pointPct, widthPx);
  }

  runEffortSlide(cx: Context, token: number, startPx: number, toPx: number): void {
    const ticks = Math.max(
      1,
      Math.round(
        AGENT_LAUNCH_OPTIONS__EFFORT_BAR_SLIDE_MS / AGENT_LAUNCH_OPTIONS__EFFORT_BAR_SLIDE_STEP_MS,
      ),
    );
    cx.spawn(async (taskCx) => {
      for (let i = 1; i <= ticks; i++) {
        if (token !== this.effortSlideToken || this.closed) return;
        const k = i / ticks;
        const eased = k * k * (3 - 2 * k);
        this.effortSlidePx =
          i === ticks ? toPx : Math.round((startPx + (toPx - startPx) * eased) * 100) / 100;
        taskCx.notify();
        if (i < ticks) await taskCx.sleep(AGENT_LAUNCH_OPTIONS__EFFORT_BAR_SLIDE_STEP_MS);
      }
      if (token !== this.effortSlideToken || this.closed) return;
      this.effortSlidePx = null;
      taskCx.notify();
    });
  }

  beginEffortSlide(cx: Context, nextEffort?: string): void {
    const token = (this.effortSlideToken = (this.effortSlideToken ?? 0) + 1);
    const widthPx = this.effortTrackWidthPx ?? 0;
    const toPx = widthPx ? this.effortStopPx(nextEffort ?? this.effort, widthPx) : null;
    if (toPx == null) {
      this.effortSlidePx = null;
      return;
    }
    const startPx = this.effortSlidePx ?? this.effortStopPx(this.effort, widthPx) ?? toPx;
    if (startPx === toPx || typeof cx?.spawn !== "function") {
      this.effortSlidePx = null;
      return;
    }
    this.effortSlidePx = startPx;
    this.runEffortSlide(cx, token, startPx, toPx);
  }

  effortSliding(): boolean {
    return this.effortSlidePx != null;
  }

  effortThumbLeftPx(): number | null {
    return this.effortSlidePx ?? null;
  }

  setupEditors(): void {
    this.releaseEditors();
    this.editors = {};
    for (const [id, option] of Object.entries(this.spec.options)) {
      if (option.type !== "editor") continue;
      try {
        this.editors[id] = this.createEditor(id, option);
      } catch {
        delete this.editors[id];
      }
    }
  }

  createEditor(id: string, option: OptionSpec): EditorState {
    const editor: EditorState = {
      input: defineTextareaModel({
        value: (this.values[id] ?? option.default ?? "") as string,
        rows: 3,
        onUpdateValue: (value) => {
          editor.dirty = value !== this.values[id];
        },
      }),
      dirty: false,
      error: null,
    };
    if (option.language === "json") editor.input.state.set_soft_wrap(false);
    return editor;
  }

  ensureEditors(): void {
    this.editors ??= {};
    for (const [id, option] of Object.entries(this.spec.options)) {
      if (option.type !== "editor" || this.editors[id]) continue;
      try {
        this.editors[id] = this.createEditor(id, option);
      } catch {
        delete this.editors[id];
      }
    }
  }

  async loadSavedConfiguration(cx: Context): Promise<void> {
    const providers = this.spec.options.provider ? this.loadProviders() : undefined;
    await loadAgentConfiguration(this.configurationLoadSteps(this.loadGeneration, providers), cx);
  }

  configurationLoadSteps(
    generation: number,
    providers?: Promise<Record<string, ProviderRecord>>,
  ): ConfigurationLoadSteps {
    const active = () => generation === this.loadGeneration && !this.closed;
    return {
      read: readSavedSettingsText,
      store: (snapshot) => {
        if (!active()) return;
        this.snapshot = snapshot;
      },
      parse: (snapshot) => parseLoadedAgentConfiguration(snapshot, this.key),
      applySaved: async (saved, cx) => {
        if (active()) await this.applySavedConfiguration(saved, cx, providers);
      },
      markLoaded: () => {
        if (active() && this.settingsContext) this.settingsLoaded = true;
      },
      applyCachedModels: (models, saved, cx) => {
        if (active()) this.applyCachedModelCatalog(models, saved, cx);
      },
      checkCatalog: async (cx, loaded) => {
        if (active()) await this.checkCatalog(cx, loaded.saved, loaded.cached, loaded.cachedModels);
      },
      reportError: (error) => {
        if (active() && !this.models?.length) this.error = modelListErrorMessage(error);
      },
    };
  }

  async applySavedConfiguration(
    saved: SavedAgentState,
    cx: Context,
    providers?: Promise<Record<string, ProviderRecord>>,
  ): Promise<void> {
    this.values = { ...this.values, ...readValues(this.spec, saved) };
    this.collapsedAdvanced = saved.advancedArgumentsCollapsed !== false;
    for (const [id, editor] of Object.entries(this.editors)) {
      if (this.spec.options[id].language === "json")
        this.values[id] = normalizeJson(
          this.values[id] as string,
          this.spec.options[id].default as string,
        );
      editor.input.set(this.values[id] as string);
    }
    if (this.hasSource("claudeOutputStyles")) this.loadOutputStyles(cx);
    this.hidden = new Set(saved.hidden ?? []);
    this.favorites = new Set(saved.favorites ?? []);
    await this.loadProvidersForSaved(cx, providers);
    if (this.cliGroupOption()) {
      this.modelGroupStashed = false;
      this.modelGroupBeforeProvider = undefined;
      this.modelGroup = readGroup(this.cliGroupOption() as GroupOption, saved);
    }
    if (
      !this.collapsedAdvanced &&
      Object.entries(this.spec.options).some(
        ([id, option]) => option.type === "editor" && !this.editors[id],
      )
    )
      this.collapsedAdvanced = true;
    this.restoreSavedModelSelection(saved);
    this.savedApplied = true;
    this.launchIfAsked(cx);
  }

  async loadProvidersForSaved(
    cx: Context,
    providers?: Promise<Record<string, ProviderRecord>>,
  ): Promise<void> {
    if (!this.spec.options.provider) return;
    const providerIdsBefore = Object.keys(this.providers ?? {}).join();
    await (providers ?? this.loadProviders());
    if (Object.keys(this.providers ?? {}).join() !== providerIdsBefore) cx.notify();
  }

  applyCachedModelCatalog(
    cachedModels: CatalogModel[],
    _saved: SavedAgentState,
    cx: Context,
  ): void {
    this.models = cachedModels;
    this.modelsFromSeed = false;
    this.rememberModelSeed();
    cx.notify();
  }

  restoreSavedModelSelection(saved: SavedAgentState): void {
    if (!this.models?.length) return;
    this.choose(pickModel(this.models, saved.model), saved.effort);
  }

  launchIfAsked(cx: Context): void {
    if (this.modelsFromSeed) return;
    if (this.context().launchNow && this.current() && !this.launched) {
      this.launched = true;
      this.launch(cx).catch((error: unknown) => this.failLaunch(errorText(error), cx));
    }
  }

  async checkCatalog(
    cx: Context,
    saved: SavedAgentState,
    cached: CatalogEntry | undefined,
    cachedModels: CatalogModel[] | null | undefined,
  ): Promise<void> {
    const generation = this.loadGeneration;
    const { version, models } = await discoverModelCatalog(this.spec, cached?.version ?? null, () =>
      this.listModels((ms) => cx.sleep(ms)),
    );
    if (generation !== this.loadGeneration || this.closed) return;
    this.modelsFromSeed = false;
    if (JSON.stringify(models) !== JSON.stringify(cachedModels ?? [])) {
      this.models = models;
      const keep = models.find((m) => m.id === this.model);
      if (keep) this.choose(keep, this.effort);
      else this.restoreSavedModelSelection(saved);
      cx.notify();
    }
    if (this.savedApplied) this.launchIfAsked(cx);
    this.persistModelCatalog(version, models);
  }

  get models(): CatalogModel[] | null {
    return this._models;
  }
  set models(next: CatalogModel[] | null) {
    this._models = next;
    this.cliModelClassification = classifyCatalogModels(next);
    if (!this.providerId || this.providerId === "none")
      this.modelClassification = this.cliModelClassification;
    if (this.spec) this.refreshActiveClassification();
  }

  refreshActiveClassification(): void {
    const isProvider = Boolean(this.providerId && this.providerId !== "none");
    if (!isProvider) {
      this.cliModelClassification = classifyCatalogModels(this._models);
      this.modelClassification = this.cliModelClassification;
    } else {
      this.modelClassification = classifyCatalogModels(this.activeModels());
    }
    const tabsShown = Boolean(this.modelClassification?.hasFree && this.groupOption());
    this.defaultModelGroup(isProvider, tabsShown);
  }

  defaultModelGroup(isProvider: boolean, tabsShown: boolean): void {
    if (isProvider) {
      const valid = ["all", "free", "paid"].includes(this.modelGroup ?? "");
      if (!valid && tabsShown) {
        if (!this.modelGroupStashed) {
          this.modelGroupBeforeProvider = this.modelGroup;
          this.modelGroupStashed = true;
        }
        this.modelGroup = "all";
      }
      return;
    }
    if (this.modelGroupStashed) {
      this.modelGroup = this.modelGroupBeforeProvider;
      this.modelGroupStashed = false;
      this.modelGroupBeforeProvider = undefined;
    }
    if (
      tabsShown &&
      (this.modelGroup === null || this.modelGroup === undefined) &&
      !this.cliGroupOption()?.group
    )
      this.modelGroup = "all";
  }

  cliGroupOption(): GroupOption | null {
    const model = this.spec?.options.model;
    return model?.groups ? (model as GroupOption) : null;
  }

  get model(): string | null {
    return this.values.model;
  }
  set model(id: string | null) {
    this.values.model = id;
  }
  get effort(): string | null | undefined {
    return this.values.effort;
  }
  set effort(level: string | null | undefined) {
    this.values.effort = level;
  }

  groupOption(): GroupOption | null {
    if (!this.providerId || this.providerId === "none") {
      const cli = this.cliGroupOption();
      if (cli) return cli;
      return this.modelClassification?.hasFree ? ACTIVE_PROVIDER_GROUP_OPTION : null;
    }
    return this.modelClassification?.hasFree ? ACTIVE_PROVIDER_GROUP_OPTION : null;
  }

  hasSource(source: string): boolean {
    return Object.values(this.spec.options).some((option) => option.source === source);
  }

  fastAvailable(model: CatalogModel | undefined = this.current()): boolean {
    return isFastModeAvailable(this.spec, this.providerId, model);
  }

  choose(model: CatalogModel | null | undefined, effort?: unknown): void {
    selectModelAndEffort(this.values, this.spec, this.providerId, model, effort);
    if (model && this.providerId === "none") this.rememberModelSeed();
  }

  current(): CatalogModel | undefined {
    return getSelectedModel(this.activeModels(), this.model);
  }

  async listModels(sleep?: (ms: number) => Promise<void>): Promise<CatalogModel[]> {
    return fetchAgentCLIModels(this.spec, sleep);
  }

  async loadProviders(): Promise<Record<string, ProviderRecord>> {
    await refreshProviderRecords();
    this.providers = getProviderRecords() as Record<string, ProviderRecord>;
    this.providerId = reconcileProviderId(this.providers, this.providerId);
    this.refreshActiveClassification();
    return this.providers;
  }

  activeModels(): CatalogModel[] | null {
    const record = this.providers?.[this.providerId];
    const inputs = [this.key, this.providerId, this._models, record];
    const cached = this.activeModelsCache;
    if (cached && cached.inputs.every((input, index) => input === inputs[index]))
      return cached.models;
    const models = getAvailableModelsForSource(
      this.spec,
      this.key,
      this.providerId,
      this._models,
      record,
    );
    this.activeModelsCache = { inputs, models };
    return models;
  }

  setProvider(id: string, cx: Context): void {
    this.open = null;
    if (id === this.providerId) return cx.notify();
    if (this.providerId === "none") this.cliModel = this.model;
    this.providerId = id;
    this.refreshActiveClassification();
    this.modelSearch = "";
    this.modelSearchInput?.set("");
    this.scrollModelListToTop();
    const list = this.activeModels() ?? [];
    const wanted = id === "none" ? this.cliModel : this.providers[id]?.selectedModel?.[this.key];
    this.choose(pickModel(list, wanted) ?? null);
    this.persistModelSelectionAndVisibility();
    cx.notify();
  }

  rememberProviderModel(): void {
    const id = this.providerId;
    const key = this.key;
    const model = this.model;
    this.savingProvider = (this.savingProvider ?? Promise.resolve())
      .catch(() => {})
      .then(async () => {
        try {
          this.providers = (await rememberProviderSelectedModel(id, key, model)) as Record<
            string,
            ProviderRecord
          >;
        } catch (error) {
          this.error = errorText(error);
        }
      });
  }

  persistModelSelectionAndVisibility(): void {
    const key = this.key;
    const { model, effort } = this;
    const hidden = [...this.hidden];
    const favorites = [...this.favorites];

    const viaProvider = Boolean(this.spec.options.provider) && this.providerId !== "none";
    enqueueSettingsWrite(this, (all) =>
      mergeAgentFields(all, key, { hidden, favorites, ...(viaProvider ? {} : { model, effort }) }),
    );
    if (viaProvider) this.rememberProviderModel();
  }

  toggleAdvancedArguments(cx: Context): void {
    this.ensureEditors();
    this.collapsedAdvanced = !this.collapsedAdvanced;
    const collapsed = this.collapsedAdvanced;
    enqueueSettingsWrite(this, (all) =>
      mergeAgentFields(all, this.key, { advancedArgumentsCollapsed: collapsed }),
    );
    cx.notify();
  }

  persistModelGroupSelection(): void {
    this.modelGroupStashed = false;
    this.modelGroupBeforeProvider = undefined;
    const key = this.key;
    const group = this.modelGroup;
    enqueueSettingsWrite(this, (all) => mergeAgentFields(all, key, { group }));
  }

  persistLaunchPreset(patch: Record<string, unknown> = {}): void {
    const preset = { ...presetOf(this.spec, this.values), ...patch };
    enqueueSettingsWrite(this, (all) => mergeLaunchPreset(all, this.key, preset));
  }

  setLaunchOptionValue(id: string, value: unknown, cx: Context): void {
    this.values[id] = value;
    this.open = null;
    this.persistLaunchPreset();
    cx.notify();
  }

  saveOptionEditor(id: string, cx: Context): void {
    const option = this.spec.options[id];
    const editor = this.editors[id];
    const raw = editor.input.value();
    try {
      const text = option.language === "json" ? formatJson(raw) : raw;
      if (text !== raw) editor.input.set(text);
      this.values[id] = text;
      editor.dirty = false;
      editor.error = null;
      this.persistLaunchPreset();
    } catch (error) {
      editor.error = describeJsonError(error, raw);
    }
    cx.notify();
  }

  resetLaunchDefaults(cx: Context): void {
    const fresh = defaultValues(this.spec);
    this.open = null;
    for (const id of Object.keys(fresh)) {
      this.values[id] = fresh[id];
      const editor = this.editors[id];
      if (editor) {
        editor.input.set(fresh[id] as string);
        editor.dirty = false;
        editor.error = null;
      }
    }
    if (this.spec.models.default) {
      this.choose(pickModel(this.models ?? [], ""));
      this.persistModelSelectionAndVisibility();
    }
    this.persistLaunchPreset();
    cx.notify();
  }

  loadOutputStyles(cx: Context): void {
    const generation = this.loadGeneration;
    cx.spawn(async (taskCx) => {
      const custom = await listCustomOutputStyles();
      if (this.closed || generation !== this.loadGeneration) return;
      this.styles = [...BUILTIN_STYLES, ...custom.filter((n) => !BUILTIN_STYLES.includes(n))];
      taskCx.notify();
    });
  }

  openOutputStyleFile(name: string): void {
    run(HERDR__COMMAND_ID.tabNew, {
      mod: MOD__FILES_ID,
      props: { file: `${styleDir()}/${name}.md` },
    });
  }

  selectOptionChoice(id: string, name: string, cx: Context): void {
    if (name !== NEW_STYLE) return this.setLaunchOptionValue(id, name, cx);
    this.open = null;
    this.setupStyleInput();
    this.naming = true;
    this.nameFocused = false;
    this.nameError = false;
    cx.timer.after(STYLE_NAME_INPUT__MOUNT_DELAY_MS, () => this.styleInput?.focus());
    cx.notify();
  }

  cancelOutputStyleCreation(cx: Context): void {
    if (!this.naming) return;
    this.naming = false;
    this.nameFocused = false;
    this.nameError = false;
    this.styleInput?.set("");
    cx.notify();
  }

  createOutputStyle(cx: Context): void {
    const name = this.styleInput?.value().trim() ?? "";
    if (!name) return this.cancelOutputStyleCreation(cx);
    if (!isValidOutputStyleName(name)) {
      this.nameError = true;
      cx.notify();
      return;
    }
    this.naming = false;
    this.nameFocused = false;
    this.styleInput?.set("");
    const id = Object.keys(this.spec.options).find(
      (key) => this.spec.options[key].source === "claudeOutputStyles",
    );
    cx.spawn(async (taskCx) => {
      await ensureOutputStyleFile(name);
      this.values[String(id)] = name;
      this.persistLaunchPreset();
      this.loadOutputStyles(taskCx);
      this.openOutputStyleFile(name);
    });
    cx.notify();
  }

  persistModelCatalog(version: string | null | undefined, models: CatalogModel[]): void {
    const key = this.key;
    enqueueSettingsWrite(this, (all) =>
      setCatalogEntry(all, key, {
        schema: MODEL_CATALOG__SCHEMA_VERSION,
        version,
        checkedAt: Date.now(),
        models,
      }),
    );
  }

  refresh(cx: Context): void {
    if (this.refreshing) return;
    this.refreshing = true;
    this.error = "";
    if (this.settingsContext) this.previewKey = null;
    cx.notify();
    const generation = this.loadGeneration;
    cx.spawn(async (taskCx) => {
      try {
        const { version, models } = await discoverModelCatalog(this.spec, null, () =>
          this.listModels((ms) => taskCx.sleep(ms)),
        );
        if (generation !== this.loadGeneration || this.closed) return;
        if (!catalogModelsEqual(this.models, models)) {
          this.models = models;
          this.modelsFromSeed = false;
          const pick = pickModel(models, this.model);
          this.choose(pick, this.effort);
          this.persistModelCatalog(version, models);
        }
      } catch (e) {
        if (generation !== this.loadGeneration || this.closed) return;
        this.error = modelListErrorMessage(e);
      }
      this.refreshing = false;
      taskCx.notify();
    });
  }

  toggleModelVisibility(id: string): void {
    if (this.hidden.has(id)) this.hidden.delete(id);
    else this.hidden.add(id);
    this.persistModelSelectionAndVisibility();
  }

  toggleModelFavorite(id: string): void {
    if (this.favorites.has(id)) this.favorites.delete(id);
    else this.favorites.add(id);
    this.persistModelSelectionAndVisibility();
  }

  async buildAgentLaunchCommand(
    p: AgentSettingsContext,
    { preview = false }: { preview?: boolean } = {},
  ): Promise<LaunchResult> {
    const providerId = this.providerId;
    const values = { ...this.values };
    if (this.readAndValidateOptionEditors(values, preview)) return { blocked: true };
    const { providerMissing, ...launch } = await buildLaunchCommand({
      agentKey: this.key,
      spec: this.spec,
      values,
      baseArgv: p.argv as string[],
      providerId,
      preview,
    });
    if (providerMissing && !preview) {
      this.providerId = "none";
      this.open = null;
    }
    return launch;
  }

  readAndValidateOptionEditors(values: ValueState, preview = false): boolean {
    for (const [id, editor] of Object.entries(this.editors)) {
      values[id] = editor.input.value();
      if (this.spec.options[id].language === "json" && (values[id] as string).trim()) {
        const validation = validateJsonText(values[id] as string);
        if (!validation.valid) {
          if (!preview) {
            editor.error = describeJsonError(validation.error, values[id] as string);
            editor.dirty = values[id] !== this.values[id];
          }
          return true;
        }
      }
    }
    return false;
  }

  failLaunch(message: string | null | undefined, cx?: Context): void {
    if (message) this.error = message;
    this.launching = false;
    cx?.notify();
  }

  async launch(cx: Context): Promise<void> {
    const p = this.context();
    if (!this.current() || this.launching) return;
    this.launching = true;
    try {
      const space = launchSpace(p);
      if (this.settingsContext && (!space || space.machine)) {
        this.failLaunch(null, cx);
        return;
      }
      const manager = await readManagerSettings();
      const disabledMessage = agentDisabledMessage({
        key: p.key as string,
        name: (p.name ?? p.key) as string,
        remote: Boolean(space?.machine),
        disabled: manager.disabled,
      });
      if (disabledMessage) {
        this.failLaunch(disabledMessage, cx);
        return;
      }
      const built = await this.buildAgentLaunchCommand(p);
      if (!built.argv) {
        this.failLaunch(built.error, cx);
        return;
      }
      const argv = withHerdrEnvArgv(built.argv, manager.herdrEnv);
      await this.startTerminal(p, space, argv, cx);
    } catch (error) {
      this.failLaunch(errorText(error), cx);
    }
  }

  async startTerminal(
    p: AgentSettingsContext,
    space: ReturnType<typeof spaces>[number] | undefined,
    argv: string[],
    cx: Context,
  ): Promise<void> {
    this.persistModelSelectionAndVisibility();
    if (this.spec.wrap?.after === "opencodeVariant") await this.rememberVariant();
    openAgentTab(space, argv);
    if (this.settingsContext) {
      this.launching = false;
      run(HERDR__COMMAND_ID.layoutSelect, {
        stack: LAYOUT__MAIN_CONTENT_ID,
        child: LAYOUT__TERMINAL_PAGE_ID,
      });
      cx?.notify();
    } else {
      agentLaunchOptionsState.set(null);
      newTabMenuBoundsState.set(null);
      closeOverlay(p.overlay as string);
      closeOverlay(p.menu as string);
    }
  }

  async rememberVariant() {
    if (this.effort == null) return;
    await rememberModelVariant(this.model as string, this.effort);
  }

  shownModels(): CatalogModel[] {
    return this.allShownModels();
  }

  modelsForGroup(group: string | null | undefined): CatalogModel[] {
    const active = this.activeModels() ?? [];
    const isCli = !this.providerId || this.providerId === "none";
    const cliDefault = isCli ? this.cliGroupOption()?.group : undefined;
    const resolved = group ?? cliDefault ?? "all";
    if (resolved === "all") return active;
    this.modelClassification ??= classifyCatalogModels(active);
    return this.modelClassification.byGroup[resolved] ?? active;
  }

  allShownModels(): CatalogModel[] {
    const grouped = this.groupOption()
      ? this.modelsForGroup(this.modelGroup)
      : (this.activeModels() ?? []);
    return filterModelsBySearch(grouped, this.modelSearch);
  }

  modelListOptions(): ModelListOptions {
    const settingsSurface = this.settingsContext !== undefined;
    return {
      models: this.allShownModels(),
      selectedModel: this.model,
      hidden: this.hidden,
      favorites: this.favorites,
      showHidden: this.showHidden,
      hotTip: this.hotTip,
      refreshing: this.refreshing,
      isSettingsSurface: settingsSurface,
      searchInput: this.ensureModelSearchInput(),
      searchId: settingsSurface
        ? AGENT_SETTINGS__MODEL_SEARCH_INPUT_ID
        : AGENT_LAUNCH_OPTIONS__MODEL_SEARCH_INPUT_ID,
      scroll: this.modelListScroll,
      onClearSearch: (cx) => this.clearModelSearch(cx),
      onHoverTip: (optionId, hovered, cx) => {
        if (hovered) this.hotTip = optionId;
        else if (this.hotTip === optionId) this.hotTip = null;
        cx.notify();
      },
      onRefresh: (cx) => this.refresh(cx),
      onListPress: (event) => this.pressModelList(event),
      onItemClick: (key, cx) => this.clickModelListItem(key, cx),
    };
  }

  toggleOptionSelect(id: string, cx: Context): void {
    this.open = this.open === id ? null : id;
    cx.notify();
  }

  getOptionFieldLabel(option: OptionSpec, styles: boolean): string {
    if (styles && this.nameError) return "LETTERS, DIGITS, - _ ONLY";
    return styles && this.naming ? "NEW OUTPUT STYLE" : option.label;
  }

  openProviders(): void {
    const p = this.context();
    run(HERDR__COMMAND_ID.layoutSelect, {
      stack: LAYOUT__MAIN_CONTENT_ID,
      child: LAYOUT__MODEL_PROVIDERS_PAGE_ID,
    });
    agentLaunchOptionsState.set(null);
    newTabMenuBoundsState.set(null);
    if (!this.settingsContext) {
      closeOverlay(p.overlay as string);
      closeOverlay(p.menu as string);
    }
  }

  openAgentSettings(): void {
    const p = this.context();
    agentOpenState.set({ key: this.key });
    run(`${MOD__HEADER_ID}.agent-settings`);
    agentLaunchOptionsState.set(null);
    newTabMenuBoundsState.set(null);
    closeOverlay(p.overlay as string);
    closeOverlay(p.menu as string);
  }

  showSettingsShortcut(): boolean {
    return !this.settingsContext;
  }

  previewSignature(argv: string[]): string {
    return buildCommandPreviewSignature({
      argv,
      values: this.values,
      providerId: this.providerId,
      hasSelectedModel: Boolean(this.current()),
      herdrEnvEnabled: this.settingsContext?.herdrEnv !== false,
      editorValues: Object.entries(this.editors ?? {}).map(([id, editor]): [string, string] => [
        id,
        editor.input.value(),
      ]),
    });
  }

  async buildLaunchCommandPreview(argv: string[]): Promise<PreviewResult> {
    if (!this.settingsLoaded || !this.current())
      return { error: "Choose an available model before previewing the command." };
    const result = await this.buildAgentLaunchCommand({ argv }, { preview: true });
    if (result.argv)
      result.argv = withHerdrEnvArgv(result.argv, this.settingsContext?.herdrEnv !== false);
    return result.argv
      ? result
      : { error: result.error ?? "Fix invalid JSON to preview the command." };
  }

  refreshLaunchCommandPreview(argv: string[], cx: Context): void {
    const signature = this.previewSignature(argv);
    if (signature === this.previewKey) return;
    this.previewKey = signature;
    const generation = (this.commandPreviewGeneration = (this.commandPreviewGeneration ?? 0) + 1);
    this.previewResult = null;
    cx.spawn(async (taskCx) => {
      let result: PreviewResult;
      try {
        result = await this.buildLaunchCommandPreview(argv);
      } catch (e) {
        result = { error: errorMessage(e) };
      }
      if (
        this.closed ||
        this.previewKey !== signature ||
        this.commandPreviewGeneration !== generation
      )
        return;
      this.previewResult = result;
      taskCx.notify();
    });
  }

  closeAgentLaunchOptionsOverlays(): void {
    const p = props() as { overlay?: string; menu?: string } | null;
    agentLaunchOptionsState.set(null);
    newTabMenuBoundsState.set(null);
    if (p?.overlay) closeOverlay(p.overlay);
    if (p?.menu) closeOverlay(p.menu);
  }

  handleMouseDownOut(e: MouseButtonEvent, cx: Context): void {
    const bounds = newTabMenuBoundsState.get();
    if (
      bounds &&
      e.position.x >= bounds.left &&
      e.position.x <= bounds.right &&
      e.position.y >= bounds.top &&
      e.position.y <= bounds.bottom
    )
      return;
    this.closeAgentLaunchOptionsOverlays();
    cx.stop_propagation();
  }

  handleKeyDown(e: KeyEvent, cx: Context): void {
    if (e.key !== KEYBOARD__ESCAPE_KEY) return;
    this.closeAgentLaunchOptionsOverlays();
    cx.stop_propagation();
  }
}

export interface AgentConfigCore extends AgentConfigViewParts, AgentConfigShellParts {}

class EmptyBase {}
type AgentViewConstructor = new (
  ...args: ConstructorParameters<ViewClass>
) => InstanceType<ViewClass> & AgentConfigCore;
type StandaloneAgentConstructor = new () => EmptyBase & AgentConfigCore;

function installCoreDescriptors(prototype: object): void {
  for (const source of [AgentConfigCore.prototype, agentConfigViewParts, agentConfigShellParts]) {
    const descriptors = Object.getOwnPropertyDescriptors(source);
    Reflect.deleteProperty(descriptors, "constructor");
    Object.defineProperties(prototype, descriptors);
  }
}

export function createAgentConfigClass(Base: ViewClass): AgentViewConstructor;
export function createAgentConfigClass(): StandaloneAgentConstructor;
export function createAgentConfigClass(
  Base?: ViewClass,
): AgentViewConstructor | StandaloneAgentConstructor {
  if (Base) {
    class AgentConfig extends (Base as new () => object) {}
    installCoreDescriptors(AgentConfig.prototype);
    return AgentConfig as AgentViewConstructor;
  }
  class AgentConfig extends EmptyBase {}
  interface AgentConfig extends AgentConfigCore {}
  installCoreDescriptors(AgentConfig.prototype);
  return AgentConfig;
}

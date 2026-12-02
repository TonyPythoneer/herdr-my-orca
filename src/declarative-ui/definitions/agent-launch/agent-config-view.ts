import {
  PRODUCT_ASSET_PREFIX__ASSETS,
  PRODUCT_ASSET__BOT_SVG,
  PRODUCT_ASSET__ROTATE_CCW_ORCA_AGENT_FLYOUT_SVG,
  PRODUCT_ASSET__SQUARE_TERMINAL_ORCA_AGENT_FLYOUT_SVG,
} from "../../../config/definitions/product-assets.js";
import { HERDR__COMMAND_ID } from "../../../config/definitions/herdr-commands.js";
import { MOD__ORCA_FILES_ID, MOD__ORCA_AGENT_LAUNCH_OPTIONS_ID, MOD__ORCA_HEADER_ID, MOD__ORCA_NEW_TAB_MENU_ID } from "../../../config/definitions/mod-ids.js";
import { KEYBOARD__ESCAPE_KEY } from "../../../config/system-settings/keyboard.js";
import {
  AGENT_LAUNCH_OPTIONS__FAST_HOVER_CARD_POPUP_ID,
  AGENT_LAUNCH_OPTIONS__FAST_HOVER_CARD_TRIGGER_ID,
  AGENT_LAUNCH_OPTIONS__EFFORT_SELECT_TRIGGER_ID,
  AGENT_LAUNCH_OPTIONS__EFFORT_ITEM_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__EFFORT_LIST_ID,
  AGENT_LAUNCH_OPTIONS__LAUNCH_ACTION_BAR_ID,
  AGENT_LAUNCH_OPTIONS__LAUNCH_AGENT_BUTTON_ID,
  AGENT_LAUNCH_OPTIONS__MODEL_SELECT_TRIGGER_ID,
  AGENT_LAUNCH_OPTIONS__MODEL_GROUP_SELECT_TRIGGER_ID,
  AGENT_LAUNCH_OPTIONS__MODEL_GROUP_ITEM_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__MODEL_GROUP_LIST_ID,
  AGENT_LAUNCH_OPTIONS__MODEL_SOURCE_ITEM_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__MODEL_SOURCE_LIST_ID,
  AGENT_LAUNCH_OPTIONS__OPEN_AGENT_SETTINGS_BUTTON_ID,
  AGENT_LAUNCH_OPTIONS__OUTPUT_STYLE_CREATE_NEW_ID,
  AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_CLEAR_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_ITEM_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_LIST_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_SELECT_ALL_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__OPTION_SELECT_ITEM_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__OPTION_SELECT_LIST_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__OPTION_SELECT_TRIGGER_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__RESET_LAUNCH_DEFAULTS_BUTTON_ID,
  AGENT_LAUNCH_OPTIONS__ROOT_ID,
  AGENT_LAUNCH_OPTIONS__ADVANCED_ARGUMENTS_TOGGLE_ID,
  AGENT_LAUNCH_OPTIONS__FAST_MODE_TOGGLE_ID,
  AGENT_LAUNCH_OPTIONS__OPTION_BOOLEAN_TOGGLE_ID_PREFIX,
} from "../../../config/definitions/ui-ids/agent-launch-options-ids.js";
import {
  AGENT_SETTINGS__FAST_HOVER_CARD_POPUP_ID,
  AGENT_SETTINGS__FAST_HOVER_CARD_TRIGGER_ID,
  AGENT_SETTINGS__EFFORT_SELECT_TRIGGER_ID,
  AGENT_SETTINGS__EFFORT_ITEM_ID_PREFIX,
  AGENT_SETTINGS__EFFORT_LIST_ID,
  AGENT_SETTINGS__LAUNCH_ACTION_BAR_ID,
  AGENT_SETTINGS__LAUNCH_AGENT_BUTTON_ID,
  AGENT_SETTINGS__LAUNCH_CONFIGURATION_FORM_ID,
  AGENT_SETTINGS__MODEL_SELECT_TRIGGER_ID,
  AGENT_SETTINGS__MODEL_GROUP_SELECT_TRIGGER_ID,
  AGENT_SETTINGS__MODEL_GROUP_ITEM_ID_PREFIX,
  AGENT_SETTINGS__MODEL_GROUP_LIST_ID,
  AGENT_SETTINGS__MODEL_SOURCE_ITEM_ID_PREFIX,
  AGENT_SETTINGS__MODEL_SOURCE_LIST_ID,
  AGENT_SETTINGS__OPEN_AGENT_SETTINGS_BUTTON_ID,
  AGENT_SETTINGS__OUTPUT_STYLE_CREATE_NEW_ID,
  AGENT_SETTINGS__OPTION_CHECKBOX_CLEAR_ID_PREFIX,
  AGENT_SETTINGS__OPTION_CHECKBOX_ITEM_ID_PREFIX,
  AGENT_SETTINGS__OPTION_CHECKBOX_LIST_ID_PREFIX,
  AGENT_SETTINGS__OPTION_CHECKBOX_SELECT_ALL_ID_PREFIX,
  AGENT_SETTINGS__OPTION_SELECT_ITEM_ID_PREFIX,
  AGENT_SETTINGS__OPTION_SELECT_LIST_ID_PREFIX,
  AGENT_SETTINGS__OPTION_SELECT_TRIGGER_ID_PREFIX,
  AGENT_SETTINGS__RESET_LAUNCH_DEFAULTS_BUTTON_ID,
  AGENT_SETTINGS__ADVANCED_ARGUMENTS_TOGGLE_ID,
  AGENT_SETTINGS__FAST_MODE_TOGGLE_ID,
  AGENT_SETTINGS__HARNESS_OPTIONS_ROOT_ID,
  AGENT_SETTINGS__OPTION_BOOLEAN_TOGGLE_ID_PREFIX,
} from "../../../config/definitions/ui-ids/agent-settings-ids.js";
import { booleanOptionToggle, fastModeButton } from "./option-toggles.js";
import { modelList } from "./model-list.js";
import { launchCommandPreview } from "./command-preview.js";
import { hoverCardPopup, hoverCardIds, type HoverCardIds } from "./hover-card-popup.js";
import { providerIcon } from "./provider-list.js";
import {
  LAYOUT__MAIN_CONTENT_ID,
  LAYOUT__MODEL_PROVIDERS_PAGE_ID,
  LAYOUT__TERMINAL_PAGE_ID,
} from "../../../config/definitions/layout-ids.js";
import {
  selectModelAndEffort,
  type ValueState,
} from "../../../composables/agent-launch/model-selection.js";
import {
  SelectionListItem,
  SelectionScrollArea,
  SelectTrigger,
  SelectList,
  type SelectTriggerOptions,
} from "../../native/select.js";
import {
  styleDir,
  isValidOutputStyleName,
  listCustomOutputStyles,
  ensureOutputStyleFile,
} from "../../../services/agent-launch/output-style.js";
import { readManagerSettings } from "../../../services/agent-launch/manager-config.js";
import {
  errorMessage,
  formatJson,
  describeJsonError,
  normalizeJson,
  validateJsonText,
} from "../../../services/agent-launch/option-json.js";
import {
  buildLaunchCommand,
  type LaunchResult,
} from "../../../services/agent-launch/model-gateway.js";
import {
  AGENT_LOGO_ICON_FILES,
  EFFORT_LABEL,
  BUILTIN_STYLES,
  NEW_STYLE,
  MODEL_CATALOG__SCHEMA_VERSION,
} from "../../../config/definitions/agent-launch-storage.js";
import {
  AGENT_LAUNCH_OPTIONS__HOVER_CARD_CLOSE_DELAY_MS,
  AGENT_LAUNCH_OPTIONS__HOVER_CARD_OPEN_DELAY_MS,
  STYLE_NAME_INPUT__MOUNT_DELAY_MS,
} from "../../../config/ui-settings/agent-launch-options.js";
import {
  discoverModelCatalog,
  fetchAgentCLIModels,
  type CatalogEntry,
  type CatalogModel,
  modelListErrorMessage,
} from "../../../services/agent-launch/model-catalog.js";
import {
  mergeAgentFields,
  mergeLaunchPreset,
  parseLoadedAgentConfiguration,
  readStoredAgentConfiguration,
  type SavedAgentState,
  readProviderRecords,
  rememberModelVariant,
  rememberSelectedProviderModel,
  enqueueSettingsWrite,
  setCatalogEntry,
} from "../../../services/agent-launch/agent-configuration.js";
import {
  div,
  svg,
  type Context,
  type Element,
  type KeyEvent,
  type MouseButtonEvent,
  type NativeElement,
  type ViewClass,
} from "gpui-kit";
import { v_flex, h_flex, TextareaState, InputState, Input, HoverCard } from "gpui-base";
import { checking, run, props, closeOverlay, shared, setShared, spaces } from "herdr";
import { type ModelInfo } from "../../../services/model-providers/codex-provider.js";
import { IconButton } from "../../extensions/icon-button.js";
import { LIST_ITEM } from "../../extensions/list-viewport.js";
import { selectionMark } from "../../extensions/selection-ui.js";
import { dangerColor, themeTokens, type ThemeTokens } from "./theme-tokens.js";
import { optionEditorElements, type EditorState } from "./option-editor.js";
import {
  loadAgentConfiguration,
  type ConfigurationLoadSteps,
} from "../../../composables/agent-launch/configuration-loading.js";
import {
  SPECS,
  defaultValues,
  filterModelsByGroup,
  pickModel,
  presetOf,
  readGroup,
  readValues,
  reconcileProviderId,
  sectionsOf,
  buildCommandPreviewSignature,
  isFastModeAvailable,
  getAvailableModelsForSource,
  getSelectedModel,
  agentDisabledMessage,
  withHerdrEnvArgv,
  openAgentTab,
  type AgentSpec,
  type OptionSpec,
} from "../../../services/agent-launch/agent-launch.js";

type AgentKey = keyof typeof SPECS;
type GroupOption = OptionSpec & { groups: Array<{ id: string; label: string }> };
type PreviewCommand = {
  argv: string[];
  format: (argv: string[]) => string;
  copy: (command: string, cx: Context) => void;
  enabled?: boolean;
};
type JsonRecord = Record<string, unknown>;
type AgentSettingsContext = {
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

function gridColumn(element: NativeElement, span: number, minWidth = 0): NativeElement {
  return element.flex_basis(0).flex_grow(span).flex_shrink(1).min_w(minWidth);
}

const launchSpace = (p: { space?: string }): ReturnType<typeof spaces>[number] | undefined =>
  spaces().find((candidate) => candidate.id === p.space) ??
  spaces().find((candidate) => candidate.active);

export function resetDefaultsButton(
  settingsContext: AgentSettingsContext | undefined,
  t: ThemeTokens,
  onReset: (event: unknown, cx: Context) => void,
): Element {
  return h_flex()
    .id(
      settingsContext
        ? AGENT_SETTINGS__RESET_LAUNCH_DEFAULTS_BUTTON_ID
        : AGENT_LAUNCH_OPTIONS__RESET_LAUNCH_DEFAULTS_BUTTON_ID,
    )
    .h(24)
    .px(6)
    .gap(6)
    .items_center()
    .rounded(6)
    .cursor_pointer()
    .hover((s) => s.bg(t.hover))
    .on_click(onReset)
    .child(div().text_size(10).text_color(t.muted).child("Reset defaults"))
    .child(svg(PRODUCT_ASSET__ROTATE_CCW_ORCA_AGENT_FLYOUT_SVG).size(14).text_color(t.muted));
}

class AgentConfigCore {
  declare settingsContext: AgentSettingsContext | undefined;
  declare key: AgentKey;
  declare spec: AgentSpec;
  declare values: ValueState;
  declare models: CatalogModel[] | null;
  declare error: string;
  declare hidden: Set<string>;
  declare modelGroup: string | null | undefined;
  declare groupOpen: boolean;
  declare showHidden: boolean;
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
  declare styleInput: InputState;
  declare editors: Record<string, EditorState>;
  declare launched: boolean;
  declare launching: boolean;
  declare litellmEnabled: boolean;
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
    return this.settingsContext ?? props() ?? {};
  }

  close(): void {
    this.closed = true;
  }

  init(_props: unknown, cx: Context): void {
    this.closed = false;
    this.key = (this.context().key ?? "claude") as AgentKey;
    this.spec = SPECS[this.key];
    this.values = { ...defaultValues(this.spec), model: null, effort: null };
    this.models = null;
    this.error = "";
    this.hidden = new Set();
    this.modelGroup = this.groupOption()?.group ?? null;
    this.groupOpen = false;
    this.showHidden = false;
    this.collapsedAdvanced = true;
    this.snapshot = null;
    this.open = null;

    this.providers = {};
    this.providerId = "none";
    this.cliModel = null;

    this.fast = false;
    this.hotTip = null;

    this.styles = BUILTIN_STYLES;
    this.naming = false;
    this.nameFocused = false;
    this.nameError = false;
    this.setupStyleInput();
    this.setupEditors();

    if (checking()) return;

    cx.spawn((taskCx) => this.loadSavedConfiguration(taskCx));
  }

  setupStyleInput(): void {
    this.styleInput = InputState.new({ placeholder: "style name" });
    this.styleInput.on("submit", (_e, eventCx) => this.createOutputStyle(eventCx));
    this.styleInput.on("change", (_e, eventCx) => {
      this.nameError = false;
      eventCx.notify();
    });
    this.styleInput.on("focus", () => {
      this.nameFocused = true;
    });

    this.styleInput.on("blur", (_e, eventCx) => {
      if (this.nameFocused) this.cancelOutputStyleCreation(eventCx);
    });
  }

  setupEditors(): void {
    this.editors = {};
    for (const [id, option] of Object.entries(this.spec.options)) {
      if (option.type !== "editor") continue;
      const editor = {
        input: TextareaState.new({ value: (option.default ?? "") as string, rows: 3 }),
        dirty: false,
        error: null,
      };
      if (option.language === "json") editor.input.set_soft_wrap(false);
      editor.input.on("change", (_e, eventCx) => {
        editor.dirty = editor.input.value() !== this.values[id];
        eventCx.notify();
      });
      this.editors[id] = editor;
    }
  }

  async loadSavedConfiguration(cx: Context): Promise<void> {
    await loadAgentConfiguration(this.configurationLoadSteps(), cx);
  }

  configurationLoadSteps(): ConfigurationLoadSteps {
    return {
      read: readStoredAgentConfiguration,
      store: (stored) => {
        this.snapshot = stored.snapshot;
        this.litellmEnabled = stored.litellmEnabled;
      },
      parse: (snapshot) => parseLoadedAgentConfiguration(snapshot, this.key),
      applySaved: (saved, cx) => this.applySavedConfiguration(saved, cx),
      markLoaded: () => {
        if (this.settingsContext) this.settingsLoaded = true;
      },
      applyCachedModels: (models, saved, cx) => this.applyCachedModelCatalog(models, saved, cx),
      checkCatalog: (cx, loaded) =>
        this.checkCatalog(cx, loaded.saved, loaded.cached, loaded.cachedModels),
      reportError: (error) => {
        if (!this.models?.length) this.error = modelListErrorMessage(error);
      },
    };
  }

  async applySavedConfiguration(saved: SavedAgentState, cx: Context): Promise<void> {
    this.values = { ...this.values, ...readValues(this.spec, saved) };
    this.collapsedAdvanced = saved.advancedArgumentsCollapsed !== false;
    for (const [id, editor] of Object.entries(this.editors)) {
      if (this.spec.options[id].language === "json")
        this.values[id] = normalizeJson(
          this.values[id] as string,
          this.spec.options[id].default as string,
        );
      editor.input.set_value(this.values[id] as string);
    }
    if (this.hasSource("claudeOutputStyles")) this.loadOutputStyles(cx);
    this.hidden = new Set(saved.hidden ?? []);
    if (this.spec.options.provider) await this.loadProviders();
    if (this.groupOption()) this.modelGroup = readGroup(this.groupOption() as GroupOption, saved);
  }

  applyCachedModelCatalog(cachedModels: CatalogModel[], saved: SavedAgentState, cx: Context): void {
    this.models = cachedModels;
    this.restoreSavedModelSelection(saved);
    cx.notify();
    this.launchIfAsked(cx);
  }

  restoreSavedModelSelection(saved: SavedAgentState): void {
    if (!this.models?.length) return;
    this.choose(pickModel(this.models, saved.model), saved.effort);
  }

  launchIfAsked(cx: Context): void {
    if (this.context().launchNow && this.current() && !this.launched) {
      this.launched = true;
      this.launch(cx);
    }
  }

  async checkCatalog(
    cx: Context,
    saved: SavedAgentState,
    cached: CatalogEntry | undefined,
    cachedModels: CatalogModel[] | null | undefined,
  ): Promise<void> {
    const { version, models } = await discoverModelCatalog(this.spec, cached?.version ?? null, () =>
      this.listModels(),
    );
    if (JSON.stringify(models) !== JSON.stringify(cachedModels ?? [])) {
      this.models = models;
      const keep = models.find((m) => m.id === this.model);
      if (keep) this.choose(keep, this.effort);
      else this.restoreSavedModelSelection(saved);
      cx.notify();
    }
    this.launchIfAsked(cx);
    this.persistModelCatalog(version, models);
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
    const model = this.spec.options.model;
    return this.providerId === "none" && model?.groups ? (model as GroupOption) : null;
  }

  hasSource(source: string): boolean {
    return Object.values(this.spec.options).some((option) => option.source === source);
  }

  fastAvailable(model: CatalogModel | undefined = this.current()): boolean {
    return isFastModeAvailable(this.spec, this.providerId, model);
  }

  choose(model: CatalogModel | null | undefined, effort?: unknown): void {
    selectModelAndEffort(this.values, this.spec, this.providerId, model, effort);
  }

  current(): CatalogModel | undefined {
    return getSelectedModel(this.activeModels(), this.model);
  }

  async listModels(): Promise<CatalogModel[]> {
    return fetchAgentCLIModels(this.spec);
  }

  async loadProviders(): Promise<Record<string, ProviderRecord>> {
    this.providers = (await readProviderRecords()) as Record<string, ProviderRecord>;
    this.providerId = reconcileProviderId(this.providers, this.providerId);
    return this.providers;
  }

  activeModels(): CatalogModel[] | null {
    return getAvailableModelsForSource(
      this.spec,
      this.key,
      this.providerId,
      this.models,
      this.providers?.[this.providerId],
    );
  }

  setProvider(id: string, cx: Context): void {
    this.open = null;
    if (id === this.providerId) return cx.notify();
    if (this.providerId === "none") this.cliModel = this.model;
    this.providerId = id;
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
    this.savingProvider = (this.savingProvider ?? Promise.resolve()).then(() =>
      rememberSelectedProviderModel(id, key, model),
    );
  }

  persistModelSelectionAndVisibility(): void {
    const key = this.key;
    const { model, effort } = this;
    const hidden = [...this.hidden];

    const viaProvider = Boolean(this.spec.options.provider) && this.providerId !== "none";
    enqueueSettingsWrite(this, (all) =>
      mergeAgentFields(all, key, { hidden, ...(viaProvider ? {} : { model, effort }) }),
    );
    if (viaProvider) this.rememberProviderModel();
  }

  toggleAdvancedArguments(cx: Context): void {
    this.collapsedAdvanced = !this.collapsedAdvanced;
    const collapsed = this.collapsedAdvanced;
    enqueueSettingsWrite(this, (all) =>
      mergeAgentFields(all, this.key, { advancedArgumentsCollapsed: collapsed }),
    );
    cx.notify();
  }

  persistModelGroupSelection(): void {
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

  toggleCheckboxOption(id: string, item: string, cx: Context): void {
    const on = new Set(this.values[id] as string[]);
    if (on.has(item)) on.delete(item);
    else on.add(item);
    this.values[id] = [...on];
    this.persistLaunchPreset();
    cx.notify();
  }

  setAllCheckboxOptions(id: string, all: boolean, cx: Context): void {
    this.values[id] = all ? this.spec.options[id].items!.map((item) => item.id) : [];
    this.persistLaunchPreset();
    cx.notify();
  }

  saveOptionEditor(id: string, cx: Context): void {
    const option = this.spec.options[id];
    const editor = this.editors[id];
    const raw = editor.input.value();
    try {
      const text = option.language === "json" ? formatJson(raw) : raw;
      if (text !== raw) editor.input.set_value(text);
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
        editor.input.set_value(fresh[id] as string);
        editor.dirty = false;
        editor.error = null;
      }
    }
    this.persistLaunchPreset();
    cx.notify();
  }

  loadOutputStyles(cx: Context): void {
    cx.spawn(async (taskCx) => {
      const custom = await listCustomOutputStyles();
      if (this.closed) return;
      this.styles = [...BUILTIN_STYLES, ...custom.filter((n) => !BUILTIN_STYLES.includes(n))];
      taskCx.notify();
    });
  }

  openOutputStyleFile(name: string): void {
    run(HERDR__COMMAND_ID.tabNew, {
      mod: MOD__ORCA_FILES_ID,
      props: { file: `${styleDir()}/${name}.md` },
    });
  }

  selectOptionChoice(id: string, name: string, cx: Context): void {
    if (name !== NEW_STYLE) return this.setLaunchOptionValue(id, name, cx);
    this.open = null;
    this.naming = true;
    this.nameFocused = false;
    this.nameError = false;
    cx.timer.after(STYLE_NAME_INPUT__MOUNT_DELAY_MS, () => this.styleInput.focus());
    cx.notify();
  }

  cancelOutputStyleCreation(cx: Context): void {
    if (!this.naming) return;
    this.naming = false;
    this.nameFocused = false;
    this.nameError = false;
    this.styleInput.set_value("");
    cx.notify();
  }

  createOutputStyle(cx: Context): void {
    const name = this.styleInput.value().trim();
    if (!name) return this.cancelOutputStyleCreation(cx);
    if (!isValidOutputStyleName(name)) {
      this.nameError = true;
      cx.notify();
      return;
    }
    this.naming = false;
    this.nameFocused = false;
    this.styleInput.set_value("");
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
    const key = this.key;
    enqueueSettingsWrite(this, (all) => setCatalogEntry(all, key, null));
    cx.notify();
    cx.spawn(async (taskCx) => {
      try {
        const { version, models } = await discoverModelCatalog(this.spec, null, () =>
          this.listModels(),
        );
        this.models = models;
        const pick = pickModel(models, this.model);
        this.choose(pick, this.effort);
        this.persistModelCatalog(version, models);
      } catch (e) {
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
      setShared(MOD__ORCA_AGENT_LAUNCH_OPTIONS_ID, null);
      setShared(`${MOD__ORCA_NEW_TAB_MENU_ID}.bounds`, null);
      closeOverlay(p.overlay as string);
      closeOverlay(p.menu as string);
    }
  }

  async rememberVariant() {
    if (this.effort == null) return;
    await rememberModelVariant(this.model as string, this.effort);
  }

  groupSelect(t: ThemeTokens): Element {
    const option = this.groupOption() as GroupOption;
    return h_flex()
      .id(
        this.settingsContext
          ? AGENT_SETTINGS__MODEL_GROUP_SELECT_TRIGGER_ID
          : AGENT_LAUNCH_OPTIONS__MODEL_GROUP_SELECT_TRIGGER_ID,
      )
      .w(80)
      .h(LIST_ITEM.height)
      .px(8)
      .gap(6)
      .items_center()
      .justify_between()
      .rounded(LIST_ITEM.radius)
      .border_1()
      .border_color(this.groupOpen ? t.ring : t.input)
      .bg(t.raised)
      .cursor_pointer()
      .on_click((_e, cx) => {
        this.groupOpen = !this.groupOpen;
        cx.notify();
      })
      .child(
        div()
          .text_size(11)
          .text_color(t.foreground)
          .child(
            option.groups.find((g) => g.id === this.modelGroup)?.label ??
              (this.modelGroup as string),
          ),
      )
      .child(div().text_size(10).text_color(t.muted).child("▾"));
  }

  shownModels(): CatalogModel[] {
    if (!this.groupOption()) return this.activeModels() ?? [];
    return filterModelsByGroup(this.models ?? [], this.modelGroup);
  }

  withGroupFilter(el: Element, t: ThemeTokens): Element {
    const option = this.groupOption() as GroupOption;
    return el
      .child(
        h_flex()
          .mx(6)
          .mb(2)
          .h(LIST_ITEM.height)
          .px(4)
          .gap(8)
          .items_center()
          .child(div().flex_1().text_size(11).text_color(t.muted).child("SHOW"))
          .child(this.groupSelect(t)),
      )
      .when(this.groupOpen, (inner) =>
        inner.child(
          v_flex()
            .mx(6)
            .mb(2)
            .py(2)
            .rounded(6)
            .border_1()
            .border_color(t.border)
            .bg(t.popover)
            .child(
              this.scrollArea(
                this.settingsContext
                  ? AGENT_SETTINGS__MODEL_GROUP_LIST_ID
                  : AGENT_LAUNCH_OPTIONS__MODEL_GROUP_LIST_ID,
                option.groups.map((g) =>
                  this.selectionListItem(
                    `${this.settingsContext ? AGENT_SETTINGS__MODEL_GROUP_ITEM_ID_PREFIX : AGENT_LAUNCH_OPTIONS__MODEL_GROUP_ITEM_ID_PREFIX}${g.id}`,
                    t,
                    4,
                  )
                    .on_click((_e, cx) => {
                      this.modelGroup = g.id;
                      this.groupOpen = false;
                      this.persistModelGroupSelection();
                      cx.notify();
                    })
                    .child(div().flex_1().text_size(12).text_color(t.foreground).child(g.label))
                    .when(this.modelGroup === g.id, (row) =>
                      row.child(div().text_color(t.accent).child("✓")),
                    ),
                ),
              ),
            ),
        ),
      );
  }

  modelListOptions(t: ThemeTokens): Parameters<typeof modelList>[0] {
    return {
      models: this.shownModels(),
      selectedModel: this.model,
      effort: this.effort,
      hidden: this.hidden,
      showHidden: this.showHidden,
      hotTip: this.hotTip,
      refreshing: this.refreshing,
      isSettingsSurface: this.settingsContext !== undefined,
      theme: t,
      withGroupFilter: this.groupOption()
        ? (element) => this.withGroupFilter(element, t)
        : undefined,
      scrollArea: (id, rows, fixedHeight) => this.scrollArea(id, rows, fixedHeight),
      onHoverTip: (optionId, hovered, cx) => {
        if (hovered) this.hotTip = optionId;
        else if (this.hotTip === optionId) this.hotTip = null;
        cx.notify();
      },
      onSelect: (model, effort, cx) => {
        this.choose(model, effort);
        this.open = null;
        this.groupOpen = false;
        this.persistModelSelectionAndVisibility();
        cx.notify();
      },
      onToggleVisibility: (id, cx) => {
        this.toggleModelVisibility(id);
        cx.notify();
      },
      onToggleHidden: (cx) => {
        this.showHidden = !this.showHidden;
        cx.notify();
      },
      onRefresh: (cx) => this.refresh(cx),
    };
  }

  modelList(t: ThemeTokens): Element {
    return modelList(this.modelListOptions(t));
  }

  fastHoverCardIds(): HoverCardIds {
    return this.settingsContext
      ? {
          trigger: AGENT_SETTINGS__FAST_HOVER_CARD_TRIGGER_ID,
          popup: AGENT_SETTINGS__FAST_HOVER_CARD_POPUP_ID,
        }
      : {
          trigger: AGENT_LAUNCH_OPTIONS__FAST_HOVER_CARD_TRIGGER_ID,
          popup: AGENT_LAUNCH_OPTIONS__FAST_HOVER_CARD_POPUP_ID,
        };
  }

  tip(ids: HoverCardIds, optionId: string, label: string, trigger: Element, full = false): Element {
    const lit = div()
      .id(ids.trigger)
      .when(full, (el) => el.w_full().flex_none())
      .on_hover((hovered, cx) => {
        if (hovered) this.hotTip = optionId;
        else if (this.hotTip === optionId) this.hotTip = null;
        cx.notify();
      })
      .child(trigger);
    return HoverCard.new(ids.popup)
      .anchor("top_center")
      .open_delay(AGENT_LAUNCH_OPTIONS__HOVER_CARD_OPEN_DELAY_MS)
      .close_delay(AGENT_LAUNCH_OPTIONS__HOVER_CARD_CLOSE_DELAY_MS)
      .trigger(lit)
      .content(this.hotTip === optionId ? hoverCardPopup(label) : div());
  }

  fieldLabelIcon(id: string, icon: string, label: string, t: ThemeTokens): Element {
    return this.tip(
      hoverCardIds("control", id, this.settingsContext !== undefined),
      id,
      label,
      div()
        .size(18)
        .flex_none()
        .flex()
        .items_center()
        .justify_center()
        .accessibility_label(label)
        .child(
          svg(`${PRODUCT_ASSET_PREFIX__ASSETS}${icon}`)
            .size(12)
            .flex_none()
            .text_color(t.foreground),
        ),
    );
  }

  agentIcon(t: ThemeTokens): Element {
    const p = this.context();

    const file = AGENT_LOGO_ICON_FILES[this.key];
    if (file)
      return svg(`${PRODUCT_ASSET_PREFIX__ASSETS}${file}`).size(18).text_color(t.foreground);
    const path = String(p.icon ?? "");
    if (path) return svg(path).size(18).text_color(t.foreground);
    return svg(PRODUCT_ASSET__BOT_SVG).size(18).text_color(t.muted);
  }

  providerRow(t: ThemeTokens, responsive = false): Element {
    const space = launchSpace(this.context());
    const remote = !this.settingsContext && Boolean(space?.machine);
    const enabled = !remote;
    const label =
      this.providerId === "none"
        ? this.spec.label
        : (this.providers[this.providerId]?.name ?? "None");
    return v_flex()
      .gap(2)
      .when(!responsive, (el) => el.w(48))
      .when(responsive, (el) => el.w_full().min_w(0))
      .when(!enabled, (el) => el.opacity(0.5))
      .role("group")
      .accessibility_label(`Model source: ${label}`)
      .child(this.fieldLabelIcon("source-head", "hard-drive.svg", `Model source: ${label}`, t))
      .child(this.selectionListContainer(this.modelSourceSelectionList(t, enabled), t));
  }

  modelSourceSelectionList(t: ThemeTokens, enabled: boolean): Element {
    const rows = [
      {
        id: "none",
        label: this.spec.label,
        icon: div()
          .size(24)
          .flex_none()
          .flex()
          .items_center()
          .justify_center()
          .rounded(6)
          .bg(t.raised)
          .child(this.agentIcon(t)),
      },
      ...Object.entries(this.providers ?? {}).map(([id, record]) => ({
        id,
        label: record?.name ?? id,
        icon: providerIcon(record, t, this.litellmEnabled),
      })),
    ];
    return v_flex()
      .gap(2)
      .child(
        this.scrollArea(
          this.settingsContext
            ? AGENT_SETTINGS__MODEL_SOURCE_LIST_ID
            : AGENT_LAUNCH_OPTIONS__MODEL_SOURCE_LIST_ID,
          rows.map((option) =>
            this.tip(
              hoverCardIds("source", option.id, this.settingsContext !== undefined),
              `${this.settingsContext ? AGENT_SETTINGS__MODEL_SOURCE_ITEM_ID_PREFIX : AGENT_LAUNCH_OPTIONS__MODEL_SOURCE_ITEM_ID_PREFIX}${option.id}`,
              option.label,
              this.selectionListItem(
                `${this.settingsContext ? AGENT_SETTINGS__MODEL_SOURCE_ITEM_ID_PREFIX : AGENT_LAUNCH_OPTIONS__MODEL_SOURCE_ITEM_ID_PREFIX}${option.id}`,
                t,
                0,
              )
                .w_full()
                .pl(8)
                .pr(2)
                .gap(4)
                .justify_start()
                .accessibility_label(option.label)
                .when(!enabled, (el) => el.opacity(0.5))
                .when(enabled, (el) => el.on_click((_e, cx) => this.setProvider(option.id, cx)))
                .child(option.icon)
                .child(div().flex_1())
                .child(selectionMark(this.providerId === option.id, t)),
              true,
            ),
          ),
          true,
        ),
      );
  }

  sectionHeading(title: string, t: ThemeTokens, first = false): Element {
    const advanced = title === "HARNESS CLI ADVANCED ARGUMENTS";
    return h_flex()
      .mx(8)
      .mt(first ? 6 : 12)
      .mb(8)
      .items_center()
      .gap(6)
      .text_size(10)
      .font_medium()
      .text_color(t.dim)
      .when(advanced, (el) =>
        el
          .id(
            this.settingsContext
              ? AGENT_SETTINGS__ADVANCED_ARGUMENTS_TOGGLE_ID
              : AGENT_LAUNCH_OPTIONS__ADVANCED_ARGUMENTS_TOGGLE_ID,
          )
          .role("button")
          .accessibility_label(`${title}, ${this.collapsedAdvanced ? "collapsed" : "expanded"}`)
          .cursor_pointer()
          .on_click((_e, cx) => this.toggleAdvancedArguments(cx)),
      )
      .child(div().flex_1().child(title))
      .when(advanced, (el) =>
        el.child(
          div()
            .flex_none()
            .text_size(12)
            .child(this.collapsedAdvanced ? "›" : "⌄"),
        ),
      );
  }

  separator(t: ThemeTokens): Element {
    return div().h(1).mx(6).mt(14).bg(t.border);
  }

  openProviders(): void {
    const p = this.context();
    run(HERDR__COMMAND_ID.layoutSelect, {
      stack: LAYOUT__MAIN_CONTENT_ID,
      child: LAYOUT__MODEL_PROVIDERS_PAGE_ID,
    });
    setShared(MOD__ORCA_AGENT_LAUNCH_OPTIONS_ID, null);
    setShared(`${MOD__ORCA_NEW_TAB_MENU_ID}.bounds`, null);
    if (!this.settingsContext) {
      closeOverlay(p.overlay as string);
      closeOverlay(p.menu as string);
    }
  }

  effortList(t: ThemeTokens): Element {
    return this.scrollArea(
      this.settingsContext ? AGENT_SETTINGS__EFFORT_LIST_ID : AGENT_LAUNCH_OPTIONS__EFFORT_LIST_ID,
      (this.current()?.efforts ?? []).map((e) =>
        this.selectionListItem(
          `${this.settingsContext ? AGENT_SETTINGS__EFFORT_ITEM_ID_PREFIX : AGENT_LAUNCH_OPTIONS__EFFORT_ITEM_ID_PREFIX}${e}`,
          t,
        )
          .on_click((_e, cx) => {
            this.effort = e;
            this.open = null;
            this.persistModelSelectionAndVisibility();
            cx.notify();
          })
          .child(
            div()
              .flex_1()
              .child(EFFORT_LABEL[e] ?? e),
          )
          .child(selectionMark(this.effort === e, t)),
      ),
      true,
    );
  }

  selectionListItem(id: string, t: ThemeTokens, horizontalMargin?: number): Element {
    return SelectionListItem(id, t, horizontalMargin);
  }

  scrollArea(id: string, rows: Element[], fixedHeight = false): Element {
    return SelectionScrollArea(id, rows, fixedHeight);
  }

  selectTrigger(options: SelectTriggerOptions): Element {
    return SelectTrigger(options);
  }

  selectTriggerId(id: string): string {
    const settingsSurface = this.settingsContext !== undefined;
    if (id === "model")
      return settingsSurface
        ? AGENT_SETTINGS__MODEL_SELECT_TRIGGER_ID
        : AGENT_LAUNCH_OPTIONS__MODEL_SELECT_TRIGGER_ID;
    if (id === "effort")
      return settingsSurface
        ? AGENT_SETTINGS__EFFORT_SELECT_TRIGGER_ID
        : AGENT_LAUNCH_OPTIONS__EFFORT_SELECT_TRIGGER_ID;
    return `${settingsSurface ? AGENT_SETTINGS__OPTION_SELECT_TRIGGER_ID_PREFIX : AGENT_LAUNCH_OPTIONS__OPTION_SELECT_TRIGGER_ID_PREFIX}${id}`;
  }

  selectList(
    listId: string,
    options: { id: string; label: string; value: string }[],
    current: unknown,
    onPick: (name: string, cx: Context) => void,
    t: ThemeTokens,
  ): Element {
    return SelectList({ listId, options, current, onPick, t });
  }

  toggleOptionSelect(id: string, cx: Context): void {
    this.open = this.open === id ? null : id;
    this.groupOpen = false;
    cx.notify();
  }

  renderOptionField(id: string, t: ThemeTokens): Element | null {
    const option = this.spec.options[id];
    if (option.type === "model") {
      return this.selectTrigger({
        id: this.selectTriggerId(id),
        label: option.label,
        value: this.current()?.label ?? "…",
        open: this.open === "model",
        onToggle: (cx) => this.toggleOptionSelect("model", cx),
        t,
      });
    }
    if (option.type === "effort") {
      if ((this.current()?.efforts ?? []).length === 0) return null;
      return this.selectTrigger({
        id: this.selectTriggerId(id),
        label: option.label,
        value: EFFORT_LABEL[this.effort as string] ?? this.effort ?? "…",
        open: this.open === "effort",
        onToggle: (cx) => this.toggleOptionSelect("effort", cx),
        t,
      });
    }
    if (option.type === "toggle") return this.booleanOptionToggle(id, option, t);
    return this.optionSelectTrigger(id, option, t);
  }

  optionSelectTrigger(id: string, option: OptionSpec, t: ThemeTokens): Element {
    const styles = option.source === "claudeOutputStyles";
    return this.selectTrigger({
      id: this.selectTriggerId(id),
      label: this.getOptionFieldLabel(option, styles),
      value: this.values[id] as string,
      open: this.open === id || (styles && this.naming),
      onToggle: (cx) => {
        if (styles && this.naming) return;
        this.toggleOptionSelect(id, cx);
      },
      t,
      valueEl: styles && this.naming ? this.outputStyleNameInput() : null,
      borderColor: styles && this.nameError ? dangerColor() : null,
    });
  }

  getOptionFieldLabel(option: OptionSpec, styles: boolean): string {
    if (styles && this.nameError) return "LETTERS, DIGITS, - _ ONLY";
    return styles && this.naming ? "NEW OUTPUT STYLE" : option.label;
  }

  outputStyleNameInput(): Element {
    return div()
      .flex_1()
      .min_w(0)
      .on_key_down((e, cx) => {
        if (e.key === KEYBOARD__ESCAPE_KEY) {
          this.cancelOutputStyleCreation(cx);
          cx.stop_propagation();
        }
      })
      .child(Input.new(this.styleInput));
  }

  renderOptionSelectionList(id: string, t: ThemeTokens): Element | null {
    const option = this.spec.options[id];
    if (option.type === "model") return this.modelList(t);
    if (option.type === "effort") return this.effortList(t);
    if (option.type === "toggle") return v_flex();
    const choices =
      option.source === "claudeOutputStyles"
        ? [...this.styles, NEW_STYLE]
        : (option.choices as string[]);
    const settingsSurface = this.settingsContext !== undefined;
    const itemIdPrefix = settingsSurface
      ? AGENT_SETTINGS__OPTION_SELECT_ITEM_ID_PREFIX
      : AGENT_LAUNCH_OPTIONS__OPTION_SELECT_ITEM_ID_PREFIX;
    const items = choices.map((value) => {
      let itemId = `${itemIdPrefix}${id}-${value}`;
      if (value === NEW_STYLE)
        itemId = settingsSurface
          ? AGENT_SETTINGS__OUTPUT_STYLE_CREATE_NEW_ID
          : AGENT_LAUNCH_OPTIONS__OUTPUT_STYLE_CREATE_NEW_ID;
      return { id: itemId, label: value, value };
    });
    return this.selectList(
      `${settingsSurface ? AGENT_SETTINGS__OPTION_SELECT_LIST_ID_PREFIX : AGENT_LAUNCH_OPTIONS__OPTION_SELECT_LIST_ID_PREFIX}${id}`,
      items,
      this.values[id],
      (name, cx) => this.selectOptionChoice(id, name, cx),
      t,
    );
  }

  selectFieldGroup(ids: string[], t: ThemeTokens): Element[] {
    const box = (list: Element | null) =>
      v_flex()
        .mx(6)
        .py(4)
        .rounded(8)
        .border_1()
        .border_color(t.border)
        .bg(t.popover)
        .child(list as Element);
    const cells = ids.map((id) => this.renderOptionField(id, t)).filter(Boolean) as Element[];
    return [
      h_flex().mx(6).gap(8).children(cells),
      ...ids
        .filter((id) => this.open === id && this.renderOptionField(id, t))
        .map((id) => box(this.renderOptionSelectionList(id, t))),
    ];
  }

  checkboxOptionAction(id: string, label: string, all: boolean, t: ThemeTokens): Element {
    let actionId: string;
    if (all) {
      actionId = this.settingsContext
        ? `${AGENT_SETTINGS__OPTION_CHECKBOX_SELECT_ALL_ID_PREFIX}${id}`
        : `${AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_SELECT_ALL_ID_PREFIX}${id}`;
    } else {
      actionId = this.settingsContext
        ? `${AGENT_SETTINGS__OPTION_CHECKBOX_CLEAR_ID_PREFIX}${id}`
        : `${AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_CLEAR_ID_PREFIX}${id}`;
    }
    return div()
      .id(actionId)
      .cursor_pointer()
      .text_size(10)
      .text_color(t.accent)
      .hover((s) => s.opacity(0.7))
      .on_click((_e, cx) => this.setAllCheckboxOptions(id, all, cx))
      .child(label);
  }

  checkboxGroup(id: string, t: ThemeTokens): Element {
    const option = this.spec.options[id];
    const on = new Set(this.values[id] as string[]);
    const settingsSurface = this.settingsContext !== undefined;
    return v_flex()
      .mx(6)
      .py(6)
      .px(10)
      .gap(4)
      .rounded(7)
      .border_1()
      .border_color(t.input)
      .bg(t.raised)
      .child(
        h_flex()
          .gap(8)
          .items_center()
          .child(div().flex_1().text_size(9).text_color(t.dim).child(option.label))
          .when(option.bulk, (el) =>
            el
              .child(this.checkboxOptionAction(id, "all", true, t))
              .child(this.checkboxOptionAction(id, "clear", false, t)),
          ),
      )
      .child(
        this.scrollArea(
          `${settingsSurface ? AGENT_SETTINGS__OPTION_CHECKBOX_LIST_ID_PREFIX : AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_LIST_ID_PREFIX}${id}`,
          option.items!.map((item) => {
            const checked = on.has(item.id);
            return this.selectionListItem(
              `${settingsSurface ? AGENT_SETTINGS__OPTION_CHECKBOX_ITEM_ID_PREFIX : AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_ITEM_ID_PREFIX}${id}-${item.id}`,
              t,
              0,
            )
              .flex_shrink(0)
              .on_click((_e, cx) => this.toggleCheckboxOption(id, item.id, cx))
              .child(
                div()
                  .size(14)
                  .flex_none()
                  .flex()
                  .items_center()
                  .justify_center()
                  .rounded(3)
                  .border_1()
                  .border_color(checked ? t.accent : t.muted)
                  .text_size(10)
                  .text_color(t.accent)
                  .child(checked ? "✓" : ""),
              )
              .child(item.label ?? item.id);
          }),
        ),
      );
  }

  sectionBody(
    section: { title: string; options: string[]; gap?: number },
    t: ThemeTokens,
  ): Element {
    if (section.title === "HARNESS CLI ARGUMENTS") return this.launchArgumentsForm(t);
    const rows = this.spec.ui?.rows ?? [];
    const done = new Set();
    const parts = [];
    for (const id of section.options) {
      if (done.has(id)) continue;
      const option = this.spec.options[id];
      const row = rows.find((ids) => ids.includes(id));
      if (row) {
        const ids = row.filter((rowId) => section.options.includes(rowId));
        ids.forEach((rowId) => done.add(rowId));
        parts.push(...this.selectFieldGroup(ids, t));
      } else if (option.type === "provider") parts.push(this.providerRow(t));
      else if (option.type === "checklist") parts.push(this.checkboxGroup(id, t));
      else if (option.type === "editor") parts.push(...optionEditorElements(this, id, t));
      else parts.push(...this.selectFieldGroup([id], t));
    }
    return v_flex()
      .w_full()
      .gap(section.gap ?? 8)
      .children(parts);
  }

  launchArgumentsForm(t: ThemeTokens): Element {
    return h_flex()
      .w_full()
      .min_w(0)
      .mx(6)
      .gap(10)
      .items_start()
      .child(gridColumn(this.providerRow(t, true), 2, 48))
      .child(gridColumn(this.modelSelectionField(t), 6))
      .child(gridColumn(this.effortRadioGroup(t), 3, 78))
      .when(this.spec.options.fast, (el) => el.child(gridColumn(this.fastModeToggle(t), 1, 30)));
  }

  selectionListContainer(list: Element | null, t: ThemeTokens): Element {
    const box = v_flex().mx(6).py(4).rounded(8).border_1().border_color(t.border).bg(t.popover);
    return box.child(list as Element);
  }

  modelSelectionField(t: ThemeTokens): Element {
    return v_flex()
      .gap(2)
      .child(this.fieldLabelIcon("model-head", "bot.svg", "Model", t))
      .child(this.selectionListContainer(this.modelList(t), t))
      .min_w(0);
  }

  effortRadioGroup(t: ThemeTokens): Element {
    const efforts = this.current()?.efforts ?? [];
    return v_flex()
      .gap(2)
      .child(this.fieldLabelIcon("effort-head", "sliders-horizontal.svg", "Effort", t))
      .child(
        efforts.length
          ? this.selectionListContainer(this.effortList(t), t)
          : div().px(4).py(2).rounded(4).bg(t.raised).text_size(10).text_color(t.muted).child("—"),
      );
  }

  fastModeToggle(t: ThemeTokens): Element {
    const on = Boolean(this.values.fast);
    const enabled = this.fastAvailable();
    const button = fastModeButton({
      id: this.settingsContext
        ? AGENT_SETTINGS__FAST_MODE_TOGGLE_ID
        : AGENT_LAUNCH_OPTIONS__FAST_MODE_TOGGLE_ID,
      on,
      enabled,
      t,
      onToggle: (cx) => {
        this.values.fast = !on;
        this.persistLaunchPreset();
        cx.notify();
      },
    });
    return v_flex()
      .gap(2)
      .flex_none()
      .child(div().h(18))
      .child(
        this.tip(
          this.fastHoverCardIds(),
          "fast",
          enabled ? "Fast mode" : "Fast mode is unavailable for this model",
          button,
        ),
      );
  }

  booleanOptionToggle(id: string, option: OptionSpec, t: ThemeTokens): Element {
    const on = Boolean(this.values[id]);
    return booleanOptionToggle(option.label, {
      id: `${
        this.settingsContext
          ? AGENT_SETTINGS__OPTION_BOOLEAN_TOGGLE_ID_PREFIX
          : AGENT_LAUNCH_OPTIONS__OPTION_BOOLEAN_TOGGLE_ID_PREFIX
      }${id}`,
      on,
      enabled: id === "fast" ? this.fastAvailable() : true,
      t,
      onToggle: (cx) => {
        this.values[id] = !on;
        this.persistLaunchPreset();
        cx.notify();
      },
    });
  }

  openAgentSettings(): void {
    const p = this.context();
    setShared("agent-manager.open-agent", { key: this.key });
    run(`${MOD__ORCA_HEADER_ID}.agent-settings`);
    setShared(MOD__ORCA_AGENT_LAUNCH_OPTIONS_ID, null);
    setShared(`${MOD__ORCA_NEW_TAB_MENU_ID}.bounds`, null);
    closeOverlay(p.overlay as string);
    closeOverlay(p.menu as string);
  }

  showSettingsShortcut(): boolean {
    return !this.settingsContext;
  }

  resetDefaultsButton(t: ThemeTokens): Element {
    return resetDefaultsButton(this.settingsContext, t, (_e, cx) => this.resetLaunchDefaults(cx));
  }

  header(t: ThemeTokens): Element {
    return h_flex()
      .h(26)
      .mx(6)
      .mb(2)
      .gap(8)
      .items_center()
      .child(
        div()
          .text_size(13)
          .font_medium()
          .text_color(t.foreground)
          .child(this.settingsContext ? "Harness CLI arguments" : this.spec.label),
      )
      .child(div().flex_1())
      .when(this.models && this.spec.ui?.reset, (el) => el.child(this.resetDefaultsButton(t)))
      .when(this.showSettingsShortcut(), (el) =>
        el.child(
          IconButton(
            this.settingsContext
              ? AGENT_SETTINGS__OPEN_AGENT_SETTINGS_BUTTON_ID
              : AGENT_LAUNCH_OPTIONS__OPEN_AGENT_SETTINGS_BUTTON_ID,
            "Open " + this.spec.label + " settings",
            svg(PRODUCT_ASSET__BOT_SVG).size(19),
            {
              t: {
                muted: t.muted,
                foreground: t.foreground,
                background: t.background,
                hover: t.hover,
                dim: t.dim,
              },
              size: 26,
              radius: null,
              hoverBg: null,
              tooltip: "Open agent settings on this computer",
              onActivate: (_e, cx) => {
                cx.stop_propagation();
                this.openAgentSettings();
              },
            },
          ),
        ),
      );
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

  renderSettings(
    t: ThemeTokens,
    cx: Context,
    { argv, format, copy, enabled = false }: PreviewCommand,
  ): Element {
    if (this.settingsLoaded && this.models) this.refreshLaunchCommandPreview(argv, cx);
    const preview = this.previewResult;
    const command = preview?.argv ? format(preview.argv as string[]) : null;
    return v_flex()
      .id(AGENT_SETTINGS__LAUNCH_CONFIGURATION_FORM_ID)
      .w_full()
      .min_w(0)
      .gap(6)
      .child(this.header(t))
      .when(!this.models && !this.error, (el) =>
        el.child(div().px(8).py(6).text_color(t.muted).child("Loading models…")),
      )
      .when(Boolean(this.error), (el) =>
        el.child(div().px(8).py(6).text_color(t.blocked).child(this.error)),
      )
      .when(Boolean(this.settingsSaveError), (el) =>
        el.child(
          div()
            .px(8)
            .text_color(t.blocked)
            .child("Could not save: " + this.settingsSaveError),
        ),
      )
      .when(this.settingsLoaded, (el) =>
        el.children(
          sectionsOf(this.spec).flatMap((section, at) => [
            ...(at ? [this.separator(t)] : []),
            this.sectionHeading(section.title, t, at === 0),
            ...(section.title === "HARNESS CLI ADVANCED ARGUMENTS" && this.collapsedAdvanced
              ? []
              : [this.sectionBody(section, t)]),
          ]),
        ),
      )
      .child(this.separator(t))
      .child(
        launchCommandPreview(t, {
          command,
          argv,
          copy,
          unavailable: this.error ? "Command preview unavailable." : "Building command…",
          previewError: this.previewResult?.error,
          herdrEnvEnabled: this.settingsContext?.herdrEnv !== false,
          showOpencodeVariantNote: this.spec.wrap?.after === "opencodeVariant",
          isSettingsSurface: Boolean(this.settingsContext),
          isPreviewCurrent: () => this.previewKey === this.previewSignature(argv),
        }),
      )
      .child(this.settingsLaunchActions(t, { command, argv, enabled }));
  }

  settingsLaunchActions(
    t: ThemeTokens,
    { command, argv, enabled }: { command: string | null; argv: string[]; enabled: boolean },
  ): Element {
    const active = (spaces() ?? []).find((space) => space.active);
    const canLaunch = Boolean(command && enabled && active && !active.machine && !this.launching);
    return h_flex()
      .items_center()
      .gap(8)
      .child(
        div()
          .flex_1()
          .text_size(11)
          .text_color(t.muted)
          .child("Selections save automatically. Text editors have their own Save control."),
      )
      .child(
        div()
          .id(
            this.settingsContext
              ? AGENT_SETTINGS__LAUNCH_AGENT_BUTTON_ID
              : AGENT_LAUNCH_OPTIONS__LAUNCH_AGENT_BUTTON_ID,
          )
          .h(30)
          .px(12)
          .rounded(7)
          .flex()
          .items_center()
          .justify_center()
          .role("button")
          .accessibility_label("Launch terminal")
          .bg(canLaunch ? t.accent : t.raised)
          .text_color(canLaunch ? t.accent_foreground : t.muted)
          .tooltip(
            active?.machine
              ? "Choose a local workspace to launch this agent"
              : "Launch with the current configuration",
          )
          .when(canLaunch, (el) =>
            el.cursor_pointer().on_click((_e, eventCx) => {
              if (this.previewKey !== this.previewSignature(argv)) return;
              this.settingsContext = { ...this.settingsContext, argv, space: active!.id };
              this.launch(eventCx);
            }),
          )
          .child("Launch terminal"),
      );
  }

  closeAgentLaunchOptionsOverlays(): void {
    const p = props() as { overlay?: string; menu?: string } | null;
    setShared(MOD__ORCA_AGENT_LAUNCH_OPTIONS_ID, null);
    setShared(`${MOD__ORCA_NEW_TAB_MENU_ID}.bounds`, null);
    if (p?.overlay) closeOverlay(p.overlay);
    if (p?.menu) closeOverlay(p.menu);
  }

  handleMouseDownOut(e: MouseButtonEvent, cx: Context): void {
    const bounds = shared(`${MOD__ORCA_NEW_TAB_MENU_ID}.bounds`) as {
      left: number;
      top: number;
      right: number;
      bottom: number;
    } | null;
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

  rootId(): string {
    return this.settingsContext
      ? AGENT_SETTINGS__HARNESS_OPTIONS_ROOT_ID
      : AGENT_LAUNCH_OPTIONS__ROOT_ID;
  }

  render() {
    const t = themeTokens();
    const sections = sectionsOf(this.spec);
    return v_flex()
      .id(this.rootId())
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .on_mouse_down_out((e, cx) => this.handleMouseDownOut(e, cx))
      .on_key_down((e, cx) => this.handleKeyDown(e, cx))
      .w_full()
      .p(6)
      .gap(2)
      .bg(t.popover)
      .text_size(12)
      .when(this.models || this.showSettingsShortcut(), (el) => el.child(this.header(t)))
      .when(!this.models && !this.error, (el) =>
        el.child(div().px(14).py(6).text_color(t.muted).child("Loading models…")),
      )
      .when(Boolean(this.error), (el) =>
        el.child(div().px(14).py(6).text_color(t.blocked).child(this.error)),
      )
      .when(this.models, (el) =>
        el.children(
          sections.flatMap((section, at) => [
            ...(at > 0 ? [this.separator(t)] : []),
            this.sectionHeading(section.title, t, at === 0),
            ...(section.title === "HARNESS CLI ADVANCED ARGUMENTS" && this.collapsedAdvanced
              ? []
              : [this.sectionBody(section, t)]),
          ]),
        ),
      )
      .child(
        h_flex()
          .id(
            this.settingsContext
              ? AGENT_SETTINGS__LAUNCH_ACTION_BAR_ID
              : AGENT_LAUNCH_OPTIONS__LAUNCH_ACTION_BAR_ID,
          )
          .h(34)
          .mx(6)
          .mt(14)
          .px(12)
          .gap(8)
          .items_center()
          .rounded(7)
          .cursor_pointer()
          .role("button")
          .accessibility_label("Launch terminal")
          .bg(t.accent)
          .text_color(t.background)
          .on_click((_e, cx) => this.launch(cx))
          .child(svg(PRODUCT_ASSET__SQUARE_TERMINAL_ORCA_AGENT_FLYOUT_SVG).size(16).flex_none())
          .child(div().flex_1().child("Launch terminal"))
          .child(div().flex_none().text_size(13).child("↵")),
      );
  }
}

class EmptyBase {}
type AgentViewConstructor = new (
  ...args: ConstructorParameters<ViewClass>
) => InstanceType<ViewClass> & AgentConfigCore;
type StandaloneAgentConstructor = new () => EmptyBase & AgentConfigCore;

function installCoreDescriptors(prototype: object): void {
  const descriptors = Object.getOwnPropertyDescriptors(AgentConfigCore.prototype);
  Reflect.deleteProperty(descriptors, "constructor");
  Object.defineProperties(prototype, descriptors);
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

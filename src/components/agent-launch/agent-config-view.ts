import {
  AGENT_LAUNCH_OPTIONS__CONTROL_HOVER_CARD_POPUP_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__CONTROL_HOVER_CARD_TRIGGER_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__COPY_LAUNCH_COMMAND_BUTTON_ID,
  AGENT_LAUNCH_OPTIONS__FAST_HOVER_CARD_POPUP_ID,
  AGENT_LAUNCH_OPTIONS__FAST_HOVER_CARD_TRIGGER_ID,
  AGENT_LAUNCH_OPTIONS__HIDDEN_MODELS_COLLAPSIBLE_PANEL_ID,
  AGENT_LAUNCH_OPTIONS__LAUNCH_ACTION_BAR_ID,
  AGENT_LAUNCH_OPTIONS__LAUNCH_AGENT_BUTTON_ID,
  AGENT_LAUNCH_OPTIONS__MODEL_GROUP_SELECT_TRIGGER_ID,
  AGENT_LAUNCH_OPTIONS__MODEL_HOVER_CARD_POPUP_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__MODEL_HOVER_CARD_TRIGGER_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__MODEL_SELECTION_ITEM_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__OPEN_AGENT_SETTINGS_BUTTON_ID,
  AGENT_LAUNCH_OPTIONS__REFRESH_MODEL_LIST_BUTTON_ID,
  AGENT_LAUNCH_OPTIONS__RESET_LAUNCH_DEFAULTS_BUTTON_ID,
  AGENT_LAUNCH_OPTIONS__ROOT_ID,
  AGENT_LAUNCH_OPTIONS__SAVE_OPTION_EDITOR_BUTTON_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__SOURCE_HOVER_CARD_POPUP_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__SOURCE_HOVER_CARD_TRIGGER_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__TOGGLE_MODEL_VISIBILITY_BUTTON_ID_PREFIX,
} from "../../config/definitions/ui-ids/agent-launch-options-ids.js";
import {
  AGENT_SETTINGS__CONTROL_HOVER_CARD_POPUP_ID_PREFIX,
  AGENT_SETTINGS__CONTROL_HOVER_CARD_TRIGGER_ID_PREFIX,
  AGENT_SETTINGS__COPY_LAUNCH_COMMAND_BUTTON_ID,
  AGENT_SETTINGS__FAST_HOVER_CARD_POPUP_ID,
  AGENT_SETTINGS__FAST_HOVER_CARD_TRIGGER_ID,
  AGENT_SETTINGS__HIDDEN_MODELS_COLLAPSIBLE_PANEL_ID,
  AGENT_SETTINGS__LAUNCH_ACTION_BAR_ID,
  AGENT_SETTINGS__LAUNCH_AGENT_BUTTON_ID,
  AGENT_SETTINGS__LAUNCH_CONFIGURATION_FORM_ID,
  AGENT_SETTINGS__MODEL_GROUP_SELECT_TRIGGER_ID,
  AGENT_SETTINGS__MODEL_HOVER_CARD_POPUP_ID_PREFIX,
  AGENT_SETTINGS__MODEL_HOVER_CARD_TRIGGER_ID_PREFIX,
  AGENT_SETTINGS__MODEL_SELECTION_ITEM_ID_PREFIX,
  AGENT_SETTINGS__OPEN_AGENT_SETTINGS_BUTTON_ID,
  AGENT_SETTINGS__REFRESH_MODEL_LIST_BUTTON_ID,
  AGENT_SETTINGS__RESET_LAUNCH_DEFAULTS_BUTTON_ID,
  AGENT_SETTINGS__SAVE_OPTION_EDITOR_BUTTON_ID_PREFIX,
  AGENT_SETTINGS__SOURCE_HOVER_CARD_POPUP_ID_PREFIX,
  AGENT_SETTINGS__SOURCE_HOVER_CARD_TRIGGER_ID_PREFIX,
  AGENT_SETTINGS__TOGGLE_MODEL_VISIBILITY_BUTTON_ID_PREFIX,
} from "../../config/definitions/ui-ids/agent-settings-ids.js";
import { ModelSelectionItem } from "./model-selection-item.js";
import {
  selectModelAndEffort,
  type ValueState,
} from "../../composables/agent-launch/model-selection.js";
import {
  SelectionListItem,
  SelectionScrollArea,
  SelectTrigger,
  SelectList,
  type SelectTriggerOptions,
} from "../../primitives/select.js";
import { styleDir, styleTemplate } from "../../services/agent-launch/output-style.js";
import { EXPANSIONS } from "../../services/agent-launch/option-expansions.js";
import {
  errorMessage,
  formatJson,
  describeJsonError,
  normalizeJson,
  validateJsonText,
} from "../../services/agent-launch/option-json.js";
import {
  prepareGatewayRoute,
  parseGatewayRoute,
  validGatewayRoute,
  providerLaunchArgv,
  type GatewayRoute,
  type GatewayRouteResult,
  type LaunchResult,
} from "../../services/agent-launch/model-gateway.js";
import {
  EFFORT_LABEL,
  BUILTIN_STYLES,
  NEW_STYLE,
  MODEL_CATALOG__SCHEMA_VERSION,
  AGENT_CONFIGURATION_FILE,
  MODEL_GATEWAY_FILE,
} from "../../config/definitions/agent-launch-storage.js";
import { STYLE_NAME_INPUT__MOUNT_DELAY_MS } from "../../config/ui-settings/agent-launch-options.js";
import {
  catalogEntry,
  currentCatalogModels,
  isFresh,
  fetchAgentCLIVersion,
  fetchAgentCLIModels,
  type CatalogEntry,
  type CatalogModel,
  type SettingsFile,
} from "../../services/agent-launch/model-catalog.js";
import {
  gatewayEnabled,
  parseManagerSettings,
  readConfigurationWriteBase,
} from "../../services/agent-launch/agent-configuration.js";
import {
  div,
  image,
  svg,
  type Color,
  type Context,
  type Element,
  type KeyEvent,
  type MouseButtonEvent,
  type NativeElement,
  type ViewClass,
} from "gpui-kit";
import { v_flex, h_flex, TextareaState, Textarea, InputState, Input, HoverCard } from "gpui-base";
import {
  checking,
  run,
  props,
  closeOverlay,
  theme,
  shared,
  setShared,
  exec,
  appHome,
  home,
  readTextFile,
  writeTextFile,
  settings,
  spaces,
} from "herdr";
import {
  PROVIDER_FILE,
  parseProviderFile,
  serializeProviderFile,
  validateHost,
  writeProviderFile,
  type ModelInfo,
  type Provider,
} from "../../services/model-providers/codex-provider.js";
import { ROW } from "../../primitives/list-viewport.js";
import { selectionMark } from "../../primitives/selection-ui.js";
import { themeColor } from "../../primitives/theme-color.js";
import {
  SPECS,
  buildArgv,
  defaultValues,
  presetOf,
  readGroup,
  readValues,
  sectionsOf,
  buildCommandPreviewSignature,
  isFastModeAvailable,
  getAvailableModelsForSource,
  getSelectedModel,
  type AgentSpec,
  type OptionSpec,
} from "../../services/agent-launch/agent-flyout.js";

type AgentKey = keyof typeof SPECS;
type ThemeTokens = Record<string, Color> & { accent: Color; surface: Color; hover: Color };
type GroupOption = OptionSpec & { groups: Array<{ id: string; label: string }> };
type PreviewCommand = {
  argv: string[];
  format: (argv: string[]) => string;
  copy: (command: string, cx: Context) => void;
  enabled?: boolean;
};
type HoverCardIds = { trigger: string; popup: string };
type JsonRecord = Record<string, unknown>;
type JsonEditor = { error: { line: number } | null; dirty: boolean };
type AgentSettingsContext = {
  key?: string;
  name?: string;
  argv?: string[];
  space?: string;
  machine?: string | null;
  folder?: string;
  overlay?: string;
  menu?: string;
  icon?: string;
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
type EditorState = {
  input: TextareaState;
  dirty: boolean;
  error: { message: string; line: number } | null;
};
type SavedState = JsonRecord & {
  model?: string | null;
  effort?: string | null;
  hidden?: string[];
  advancedArgumentsCollapsed?: boolean;
  preset?: Record<string, unknown>;
};
type PreviewResult = { argv?: string[]; error?: string };
const SETTINGS = `${appHome()}/${AGENT_CONFIGURATION_FILE}`;
const GATEWAY = `${appHome()}/${MODEL_GATEWAY_FILE}`;
const dangerColor = (): Color => (settings()?.dark ? "#ef4444" : "#dc2626");
const themeTokens = (): ThemeTokens =>
  new Proxy(theme(), { get: (tokens, key: string) => themeColor(tokens[key]) }) as ThemeTokens;

function gridColumn(element: NativeElement, span: number, minWidth = 0): NativeElement {
  return element.flex_basis(0).flex_grow(span).flex_shrink(1).min_w(minWidth);
}

function providerLogoIcon(
  record: ProviderRecord | null | undefined,
  t: ThemeTokens,
): NativeElement {
  if (!record) return svg("mods/orca-assets/circle.svg").size(13).text_color(t.muted);
  const appDir = `${appHome()}/`;
  const path = String(record.iconPath ?? "");
  if (path.startsWith(appDir)) return image(path.slice(appDir.length)).w(20).h(20).rounded(4);
  return svg("mods/orca-assets/hard-drive.svg").size(14).text_color(t.muted);
}

function jsonValidationBadge(
  editor: JsonEditor,
  danger: Color,
  t: ThemeTokens,
): { text: string; color: Color; bg: Color; border: Color } {
  if (editor.error)
    return {
      text: `Invalid JSON · line ${editor.error.line}`,
      color: danger,
      bg: "#ef444414",
      border: "#ef444440",
    };
  if (editor.dirty)
    return { text: "Unsaved changes", color: t.working, bg: "#eab30814", border: "#eab30840" };
  return { text: "Valid JSON", color: t.done, bg: "#10b98114", border: "#10b98138" };
}

const launchSpace = (p: { space?: string }): ReturnType<typeof spaces>[number] | undefined =>
  spaces().find((candidate) => candidate.id === p.space) ??
  spaces().find((candidate) => candidate.active);

function saveOptionEditorButton(menu: AgentConfigCore, id: string, t: ThemeTokens): Element {
  return h_flex()
    .id(
      `${
        menu.settingsContext
          ? AGENT_SETTINGS__SAVE_OPTION_EDITOR_BUTTON_ID_PREFIX
          : AGENT_LAUNCH_OPTIONS__SAVE_OPTION_EDITOR_BUTTON_ID_PREFIX
      }${id}`,
    )
    .items_center()
    .justify_center()
    .size(22)
    .rounded(5)
    .bg(t.accent)
    .text_color(t.accent_foreground)
    .cursor_pointer()
    .tooltip("Save")
    .accessibility_label("Save")
    .on_click((_e, cx) => menu.saveOptionEditor(id, cx))
    .child(svg("mods/orca-assets/save.svg").size(14));
}

function copyLaunchCommandButton(
  menu: AgentConfigCore,
  command: string | null,
  argv: string[],
  t: ThemeTokens,
  copy: PreviewCommand["copy"],
): Element {
  return div()
    .id(
      menu.settingsContext
        ? AGENT_SETTINGS__COPY_LAUNCH_COMMAND_BUTTON_ID
        : AGENT_LAUNCH_OPTIONS__COPY_LAUNCH_COMMAND_BUTTON_ID,
    )
    .px(8)
    .h(24)
    .rounded(6)
    .flex()
    .items_center()
    .role("button")
    .accessibility_label("Copy command")
    .cursor_pointer()
    .hover((s) => s.bg(t.hover))
    .on_click((_e, eventCx) => {
      if (menu.previewKey === menu.previewSignature(argv)) copy(command as string, eventCx);
    })
    .child("Copy");
}

function optionEditorInput(
  editor: EditorState,
  t: ThemeTokens,
  json: boolean,
  mono: string,
  danger: Color,
): Element {
  return v_flex()
    .mx(6)
    .rounded(8)
    .border_1()
    .border_color(editor.error ? danger : t.border)
    .bg(t.raised)
    .child(
      (json ? div().px(8).py(6).font_family(mono) : div().px(8).py(6)).child(
        (json
          ? Textarea.new(editor.input).w_full().font_family(mono)
          : Textarea.new(editor.input).w_full()
        )
          .text_size(json ? 11 : 12)
          .text_color(t.foreground)
          .bg("#00000000"),
      ),
    );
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

  context(): AgentSettingsContext {
    return this.settingsContext ?? props() ?? {};
  }

  init(_props: unknown, cx: Context): void {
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
    try {
      this.snapshot = await readTextFile(SETTINGS).catch(() => null);
      this.litellmEnabled = gatewayEnabled(await readTextFile(GATEWAY).catch(() => null));
      cx.notify();
      const all = JSON.parse(this.snapshot ?? "{}") as SettingsFile;
      const saved = (all[this.key] ?? {}) as SavedState;
      await this.applySavedConfiguration(saved, cx);
      if (this.settingsContext) this.settingsLoaded = true;

      const cached = catalogEntry(all, this.key);
      const cachedModels = currentCatalogModels(cached);
      if (cachedModels?.length) this.applyCachedModelCatalog(cachedModels, saved, cx);
      if (isFresh(cached, cachedModels)) return;
      await this.checkCatalog(cx, saved, cached, cachedModels);
    } catch (error) {
      if (!this.models?.length) this.error = `Could not list models: ${errorMessage(error)}`;
      cx.notify();
    }
  }

  async applySavedConfiguration(saved: SavedState, cx: Context): Promise<void> {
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

  applyCachedModelCatalog(cachedModels: CatalogModel[], saved: SavedState, cx: Context): void {
    this.models = cachedModels;
    this.restoreSavedModelSelection(saved);
    cx.notify();
    this.launchIfAsked(cx);
  }

  restoreSavedModelSelection(saved: SavedState): void {
    if (!this.models?.length) return;
    const pick = this.models.find((m) => m.id === saved.model) ?? this.models[0];
    this.choose(pick, saved.effort);
  }

  launchIfAsked(cx: Context): void {
    if (this.context().launchNow && this.current() && !this.launched) {
      this.launched = true;
      this.launch(cx);
    }
  }

  async checkCatalog(
    cx: Context,
    saved: SavedState,
    cached: CatalogEntry | undefined,
    cachedModels: CatalogModel[] | null | undefined,
  ): Promise<void> {
    const [version, models] = await Promise.all([
      fetchAgentCLIVersion(this.spec.command).catch(() => cached?.version ?? null),
      this.listModels(),
    ]);
    if (!models.length) throw new Error("no models available");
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

  async listModels(): Promise<CatalogModel[]> {
    return fetchAgentCLIModels(this.spec);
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

  async loadProviders(): Promise<Record<string, ProviderRecord>> {
    const text = await readTextFile(`${appHome()}/${PROVIDER_FILE}`).catch(() => null);
    this.providers =
      (parseProviderFile(text) as { providers?: Record<string, ProviderRecord> }).providers ?? {};
    if (this.providerId !== "none" && !this.providers[this.providerId]) this.providerId = "none";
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
    this.choose(list.find((m) => m.id === wanted) ?? list[0] ?? null);
    this.persistModelSelectionAndVisibility();
    cx.notify();
  }

  rememberProviderModel(): void {
    const id = this.providerId;
    const key = this.key;
    const model = this.model;
    const file = `${appHome()}/${PROVIDER_FILE}`;
    this.savingProvider = (this.savingProvider ?? Promise.resolve()).then(async () => {
      const text = await readTextFile(file).catch(() => null);
      const parsed = parseProviderFile(text) as { providers?: Record<string, ProviderRecord> };
      const record = parsed.providers?.[id];
      if (!record) return;
      record.selectedModel = { ...(record.selectedModel ?? {}), [key]: model };
      try {
        await writeProviderFile(
          { appHome, exec, writeTextFile },
          serializeProviderFile(parsed.providers),
          text,
        );
      } catch {}
    });
  }

  enqueueConfigurationWrite(mutate: (all: SettingsFile) => void): void {
    this.saving = (this.saving ?? Promise.resolve()).then(async () => {
      let all: SettingsFile = {};
      let base = this.snapshot;

      if (this.settingsContext) {
        try {
          ({ all, base } = await this.readConfigurationWriteBase());
        } catch (e) {
          this.settingsSaveError = errorMessage(e);
          return;
        }
      } else {
        try {
          all = JSON.parse(base ?? "{}") as SettingsFile;
        } catch {}
      }
      mutate(all);
      const text = `${JSON.stringify(all, null, 2)}\n`;
      try {
        await writeTextFile(SETTINGS, text, base);
        this.snapshot = text;
        this.settingsSaveError = null;
      } catch (e) {
        if (this.settingsContext) this.settingsSaveError = errorMessage(e);
      }
    });
  }

  async readConfigurationWriteBase(): Promise<{ all: SettingsFile; base: string | null }> {
    return readConfigurationWriteBase(SETTINGS, this.snapshot, this.key);
  }

  persistModelSelectionAndVisibility(): void {
    const key = this.key;
    const { model, effort } = this;
    const hidden = [...this.hidden];

    const viaProvider = Boolean(this.spec.options.provider) && this.providerId !== "none";
    this.enqueueConfigurationWrite((all) => {
      all[key] = { ...(all[key] as SavedState), hidden, ...(viaProvider ? {} : { model, effort }) };
    });
    if (viaProvider) this.rememberProviderModel();
  }

  toggleAdvancedArguments(cx: Context): void {
    this.collapsedAdvanced = !this.collapsedAdvanced;
    const collapsed = this.collapsedAdvanced;
    this.enqueueConfigurationWrite((all) => {
      all[this.key] = {
        ...(all[this.key] as SavedState),
        advancedArgumentsCollapsed: collapsed,
      };
    });
    cx.notify();
  }

  persistModelGroupSelection(): void {
    const key = this.key;
    const group = this.modelGroup;
    this.enqueueConfigurationWrite((all) => {
      all[key] = { ...(all[key] as SavedState), group };
    });
  }

  persistLaunchPreset(patch: Record<string, unknown> = {}): void {
    const preset = { ...presetOf(this.spec, this.values), ...patch };
    this.enqueueConfigurationWrite((all) => {
      const current = all[this.key] as SavedState;
      all[this.key] = {
        ...current,
        preset: this.settingsContext ? { ...current?.preset, ...preset } : preset,
      };
    });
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
      const { stdout } = await exec("ls", [styleDir()]).catch(() => ({ stdout: "" }));
      const custom = stdout
        .split("\n")
        .filter((f) => f.endsWith(".md"))
        .map((f) => f.slice(0, -3));
      this.styles = [...BUILTIN_STYLES, ...custom.filter((n) => !BUILTIN_STYLES.includes(n))];
      taskCx.notify();
    });
  }

  openOutputStyleFile(name: string): void {
    run("tab.new", { mod: "orca-files", props: { file: `${styleDir()}/${name}.md` } });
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
    if (!/^[\w-]+$/.test(name)) {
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
      const file = `${styleDir()}/${name}.md`;
      if ((await readTextFile(file).catch(() => null)) === null) {
        await exec("mkdir", ["-p", styleDir()]);
        await writeTextFile(file, styleTemplate(name), null);
      }
      this.values[String(id)] = name;
      this.persistLaunchPreset();
      this.loadOutputStyles(taskCx);
      this.openOutputStyleFile(name);
    });
    cx.notify();
  }

  persistModelCatalog(version: string | null | undefined, models: CatalogModel[]): void {
    const key = this.key;
    this.enqueueConfigurationWrite((all) => {
      all.catalog = {
        ...all.catalog,
        [key]: { schema: MODEL_CATALOG__SCHEMA_VERSION, version, checkedAt: Date.now(), models },
      };
    });
  }

  refresh(cx: Context): void {
    if (this.refreshing) return;
    this.refreshing = true;
    this.error = "";
    if (this.settingsContext) this.previewKey = null;
    const key = this.key;
    this.enqueueConfigurationWrite((all) => {
      if (all.catalog) delete all.catalog[key];
    });
    cx.notify();
    cx.spawn(async (taskCx) => {
      try {
        const [version, models] = await Promise.all([
          fetchAgentCLIVersion(this.spec.command).catch(() => null),
          this.listModels(),
        ]);
        if (!models.length) throw new Error("no models available");
        this.models = models;
        const pick = models.find((m) => m.id === this.model) ?? models[0];
        this.choose(pick, this.effort);
        this.persistModelCatalog(version, models);
      } catch (e) {
        this.error = `Could not list models: ${errorMessage(e)}`;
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
    const expansions = await this.resolveSelectedOptionExpansions(values);
    if (this.spec.options.provider && (preview ? providerId : this.providerId) !== "none")
      return this.buildProviderLaunch(p, values, expansions, {
        preview,
        providerId: preview ? providerId : this.providerId,
      });
    return { argv: buildArgv(this.spec, p.argv as string[], values, { expansions }) };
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

  async resolveSelectedOptionExpansions(values: ValueState): Promise<Record<string, string[]>> {
    const expansions: Record<string, string[]> = {};
    for (const [id, option] of Object.entries(this.spec.options)) {
      for (const item of option.items ?? []) {
        if (item.expand && ((values[id] as string[] | undefined) ?? []).includes(item.id))
          expansions[item.expand] = await EXPANSIONS[item.expand]();
      }
    }
    return expansions;
  }

  async buildProviderLaunch(
    p: AgentSettingsContext,
    values: ValueState,
    expansions: Record<string, string[]>,
    {
      preview = false,
      providerId = this.providerId,
    }: { preview?: boolean; providerId?: string } = {},
  ): Promise<LaunchResult> {
    const file = `${appHome()}/${PROVIDER_FILE}`;
    const parsed = parseProviderFile(await readTextFile(file).catch(() => null)) as {
      providers?: Record<string, ProviderRecord>;
    };
    const record = parsed.providers?.[providerId];
    if (!record || "error" in validateHost(record.host)) {
      if (!preview) {
        this.providerId = "none";
        this.open = null;
      }
      return { error: "Model provider is no longer set up." };
    }
    let provider: Provider = { ...record, id: providerId, configPath: file };
    let model = preview ? values.model : this.model;
    if (!preview) {
      const prepared = await this.prepareGatewayRoute(providerId, model as string, record);
      if (prepared.error) return prepared;
      const route = prepared.route as GatewayRoute;
      if (!route.direct) {
        provider = {
          ...provider,
          host: route.host as string,
          configPath: route.configPath as string,
          id: route.id,
          models: Object.values(route.aliases as Record<string, string>),
          modelInfo: Object.fromEntries(
            Object.entries(route.aliases as Record<string, string>).map(([id, alias]) => [
              alias,
              record.modelInfo?.[id] ?? {},
            ]),
          ),
        };
        model = route.model as string;
      }
    }
    const argv = buildArgv(this.spec, p.argv as string[], values, {
      expansions,
      skip: ["model", "effort"],
    });
    return this.providerLaunchArgv(provider, model as string, argv);
  }

  async prepareGatewayRoute(
    providerId: string,
    model: string,
    record: ProviderRecord,
  ): Promise<GatewayRouteResult> {
    return prepareGatewayRoute(this.key, providerId, model, record);
  }

  parseGatewayRoute(stdout: string | null | undefined): GatewayRoute | null {
    return parseGatewayRoute(stdout);
  }

  validGatewayRoute(route: GatewayRoute | null): boolean {
    return validGatewayRoute(route);
  }

  providerLaunchArgv(provider: Provider, model: string, argv: string[]): LaunchResult {
    return providerLaunchArgv(this.key, provider, model, argv);
  }

  async readManagerSettings(): Promise<{ disabled: Set<string>; herdrEnv: boolean }> {
    const manager = await readTextFile(`${appHome()}/agent-manager.json`).catch(() => null);
    return parseManagerSettings(manager);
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
    const manager = await this.readManagerSettings();
    if (!space?.machine && manager.disabled.has(p.key as string)) {
      this.failLaunch(`${p.name ?? p.key} is disabled in Agent Settings.`, cx);
      return;
    }
    const built = await this.buildAgentLaunchCommand(p);
    if (!built.argv) {
      this.failLaunch(built.error, cx);
      return;
    }
    const argv = manager.herdrEnv ? ["env", "HERDR_ENV=1", ...built.argv] : built.argv;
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
    run("tab.new", {
      space: space?.id,
      ...(space?.folder ? { folder: space.folder } : {}),
      argv,
    });
    if (this.settingsContext) {
      this.launching = false;
      run("layout.select", { stack: "center-stack", child: "terminals" });
      cx?.notify();
    } else {
      setShared("orca-agent-flyout", null);
      setShared("orca-tab-dropdown.bounds", null);
      closeOverlay(p.overlay as string);
      closeOverlay(p.menu as string);
    }
  }

  async rememberVariant() {
    if (this.effort == null) return;
    const file = `${home()}/.local/state/opencode/model.json`;
    try {
      const current = await readTextFile(file).catch(() => null);
      const all = (current ? JSON.parse(current) : {}) as { variant?: Record<string, string> };
      const variant = all.variant && typeof all.variant === "object" ? all.variant : {};
      if (this.effort) variant[this.model as string] = this.effort;
      else delete variant[this.model as string];
      all.variant = variant;
      await writeTextFile(file, `${JSON.stringify(all, null, 2)}\n`, current);
    } catch {}
  }

  modelSelectionItem(m: CatalogModel, t: ThemeTokens): Element {
    return this.tip(
      this.hoverCardIds("model", m.id),
      `model-${m.id}`,
      m.label,
      ModelSelectionItem({
        itemIdPrefix: this.settingsContext
          ? AGENT_SETTINGS__MODEL_SELECTION_ITEM_ID_PREFIX
          : AGENT_LAUNCH_OPTIONS__MODEL_SELECTION_ITEM_ID_PREFIX,
        visibilityIdPrefix: this.settingsContext
          ? AGENT_SETTINGS__TOGGLE_MODEL_VISIBILITY_BUTTON_ID_PREFIX
          : AGENT_LAUNCH_OPTIONS__TOGGLE_MODEL_VISIBILITY_BUTTON_ID_PREFIX,
        model: m,
        isSelected: this.model === m.id,
        isHidden: this.hidden.has(m.id),
        theme: t,
        onSelect: (cx) => {
          this.choose(m, this.effort);
          this.open = null;
          this.groupOpen = false;
          this.persistModelSelectionAndVisibility();
          cx.notify();
        },
        onToggleVisibility: (cx) => {
          this.toggleModelVisibility(m.id);
          cx.notify();
        },
      }),
      true,
    );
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
      .h(ROW.height)
      .px(8)
      .gap(6)
      .items_center()
      .justify_between()
      .rounded(ROW.radius)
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
    return (this.models ?? []).filter(
      (m) =>
        this.modelGroup === "all" || (m.group ?? (m.free ? "free" : "paid")) === this.modelGroup,
    );
  }

  hiddenRows(hiddenModels: CatalogModel[], t: ThemeTokens): Element[] {
    if (hiddenModels.length === 0) return [];
    return [
      div()
        .id(
          this.settingsContext
            ? AGENT_SETTINGS__HIDDEN_MODELS_COLLAPSIBLE_PANEL_ID
            : AGENT_LAUNCH_OPTIONS__HIDDEN_MODELS_COLLAPSIBLE_PANEL_ID,
        )
        .px(14)
        .pt(6)
        .text_size(11)
        .text_color(t.dim)
        .cursor_pointer()
        .on_click((_e, cx) => {
          this.showHidden = !this.showHidden;
          cx.notify();
        })
        .child("-- hidden --"),
      ...(this.showHidden ? hiddenModels.map((m) => this.modelSelectionItem(m, t)) : []),
    ];
  }

  withGroupFilter(el: Element, t: ThemeTokens): Element {
    const option = this.groupOption() as GroupOption;
    return el
      .child(
        h_flex()
          .mx(6)
          .mb(2)
          .h(ROW.height)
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
                "group-list",
                option.groups.map((g) =>
                  this.selectionListItem(`group-${g.id}`, t, 4)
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

  modelList(t: ThemeTokens): Element {
    const all = this.shownModels();
    const visible = all.filter((m) => !this.hidden.has(m.id));
    const hiddenModels = all.filter((m) => this.hidden.has(m.id));

    const rows = [
      ...visible.map((m) => this.modelSelectionItem(m, t)),
      ...this.hiddenRows(hiddenModels, t),
    ];
    return v_flex()
      .gap(2)
      .when(this.groupOption(), (el) => this.withGroupFilter(el, t))
      .child(this.scrollArea("agent-config-models", rows, true))
      .child(
        div()
          .id(
            this.settingsContext
              ? AGENT_SETTINGS__REFRESH_MODEL_LIST_BUTTON_ID
              : AGENT_LAUNCH_OPTIONS__REFRESH_MODEL_LIST_BUTTON_ID,
          )
          .mx(6)
          .px(4)
          .h(ROW.height)
          .flex()
          .items_center()
          .text_size(11)
          .text_color(t.muted)
          .cursor_pointer()
          .on_click((_e, cx) => this.refresh(cx))
          .child(this.refreshing ? "Refreshing…" : "↻ Refresh list"),
      );
  }

  hoverCardPopup(label: string): Element {
    return div()
      .relative()
      .mt(4)
      .pt(7)
      .child(
        h_flex()
          .min_h(30)
          .px(10)
          .py(4)
          .items_center()
          .rounded(8)
          .border_1()
          .border_color("#e4e4e7")
          .bg("#f4f4f5")
          .shadow_md()
          .child(div().max_w(260).text_size(12).font_medium().text_color("#18181b").child(label)),
      )
      .child(
        div()
          .absolute()
          .top(0)
          .left(0)
          .right(0)
          .flex()
          .justify_center()
          .child(svg("mods/orca-assets/tip-arrow--orca-tab-dropdown.svg").w(14).h(8).flex_none()),
      );
  }

  hoverCardIds(kind: "model" | "source" | "control", identity: string): HoverCardIds {
    const isSettingsSurface = this.settingsContext !== undefined;
    switch (kind) {
      case "model":
        return {
          trigger: `${isSettingsSurface ? AGENT_SETTINGS__MODEL_HOVER_CARD_TRIGGER_ID_PREFIX : AGENT_LAUNCH_OPTIONS__MODEL_HOVER_CARD_TRIGGER_ID_PREFIX}${identity}`,
          popup: `${isSettingsSurface ? AGENT_SETTINGS__MODEL_HOVER_CARD_POPUP_ID_PREFIX : AGENT_LAUNCH_OPTIONS__MODEL_HOVER_CARD_POPUP_ID_PREFIX}${identity}`,
        };
      case "source":
        return {
          trigger: `${isSettingsSurface ? AGENT_SETTINGS__SOURCE_HOVER_CARD_TRIGGER_ID_PREFIX : AGENT_LAUNCH_OPTIONS__SOURCE_HOVER_CARD_TRIGGER_ID_PREFIX}${identity}`,
          popup: `${isSettingsSurface ? AGENT_SETTINGS__SOURCE_HOVER_CARD_POPUP_ID_PREFIX : AGENT_LAUNCH_OPTIONS__SOURCE_HOVER_CARD_POPUP_ID_PREFIX}${identity}`,
        };
      case "control":
        return {
          trigger: `${isSettingsSurface ? AGENT_SETTINGS__CONTROL_HOVER_CARD_TRIGGER_ID_PREFIX : AGENT_LAUNCH_OPTIONS__CONTROL_HOVER_CARD_TRIGGER_ID_PREFIX}${identity}`,
          popup: `${isSettingsSurface ? AGENT_SETTINGS__CONTROL_HOVER_CARD_POPUP_ID_PREFIX : AGENT_LAUNCH_OPTIONS__CONTROL_HOVER_CARD_POPUP_ID_PREFIX}${identity}`,
        };
    }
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
      .open_delay(150)
      .close_delay(0)
      .trigger(lit)
      .content(this.hotTip === optionId ? this.hoverCardPopup(label) : div());
  }

  fieldLabelIcon(id: string, icon: string, label: string, t: ThemeTokens): Element {
    return this.tip(
      this.hoverCardIds("control", id),
      id,
      label,
      div()
        .size(18)
        .flex_none()
        .flex()
        .items_center()
        .justify_center()
        .accessibility_label(label)
        .child(svg(`mods/orca-assets/${icon}`).size(12).flex_none().text_color(t.foreground)),
    );
  }

  providerIcon(record: ProviderRecord | null, t: ThemeTokens): Element {
    return div()
      .relative()
      .size(24)
      .flex_none()
      .flex()
      .items_center()
      .justify_center()
      .rounded(6)
      .bg(t.raised)
      .child(providerLogoIcon(record, t))
      .when(Boolean(record) && this.litellmEnabled === true, (el) =>
        el.child(
          div()
            .absolute()
            .right(-3)
            .bottom(-3)
            .size(13)
            .rounded_full()
            .bg(t.surface)
            .border_2()
            .border_color(t.surface)
            .flex()
            .items_center()
            .justify_center()
            .tooltip("LiteLLM enabled")
            .child(image("mods/orca-assets/litellm_favicon_light_32.png").w(9).h(9).rounded_full()),
        ),
      );
  }

  agentIcon(t: ThemeTokens): Element {
    const p = this.context();

    const byKey: Partial<Record<AgentKey, string>> = {
      claude: "claude.svg",
      codex: "codex--orca-header.svg",
      opencode: "opencode.svg",
    };
    const file = byKey[this.key];
    if (file) return svg(`mods/orca-assets/${file}`).size(18).text_color(t.foreground);
    const path = String(p.icon ?? "");
    if (path) return svg(path).size(18).text_color(t.foreground);
    return svg("mods/orca-assets/bot.svg").size(18).text_color(t.muted);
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
        icon: this.providerIcon(record, t),
      })),
    ];
    return v_flex()
      .gap(2)
      .child(
        this.scrollArea(
          "source-list",
          rows.map((option) =>
            this.tip(
              this.hoverCardIds("source", option.id),
              `source-${option.id}`,
              option.label,
              this.selectionListItem(`source-${option.id}`, t, 0)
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

  providerList(t: ThemeTokens): Element {
    const options = [
      { id: "none", label: "None" },
      ...Object.entries(this.providers ?? {}).map(([id, record]) => ({
        id,
        label: record?.name ?? id,
      })),
    ];
    return this.scrollArea(
      "provider-list",
      options
        .map((option) =>
          this.selectionListItem(`provider-${option.id}`, t)
            .on_click((_e, cx) => this.setProvider(option.id, cx))
            .child(this.providerIcon(option.id === "none" ? null : this.providers[option.id], t))
            .child(div().flex_1().min_w(0).truncate().child(option.label))
            .child(selectionMark(this.providerId === option.id, t)),
        )
        .concat(
          this.selectionListItem("provider-add", t)
            .on_click(() => this.openProviders())
            .child(
              div()
                .size(24)
                .flex_none()
                .flex()
                .items_center()
                .justify_center()
                .rounded(6)
                .bg(t.raised)
                .child(
                  svg("mods/orca-assets/plus--orca-agent-flyout.svg").size(13).text_color(t.muted),
                ),
            )
            .child(div().flex_1().min_w(0).truncate().child("Add More")),
        ),
      true,
    );
  }

  openProviders(): void {
    const p = this.context();
    run("layout.select", { stack: "center-stack", child: "model-providers" });
    setShared("orca-agent-flyout", null);
    setShared("orca-tab-dropdown.bounds", null);
    if (!this.settingsContext) {
      closeOverlay(p.overlay as string);
      closeOverlay(p.menu as string);
    }
  }

  effortList(t: ThemeTokens): Element {
    return this.scrollArea(
      "effort-list",
      (this.current()?.efforts ?? []).map((e) =>
        this.selectionListItem(`effort-${e}`, t)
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

  selectionListItem(id: string, t: ThemeTokens, inset?: number): Element {
    return SelectionListItem(id, t, inset);
  }

  scrollArea(id: string, rows: Element[], fixedHeight = false): Element {
    return SelectionScrollArea(id, rows, fixedHeight);
  }

  selectTrigger(options: SelectTriggerOptions): Element {
    return SelectTrigger(options);
  }

  selectList(
    id: string,
    options: string[],
    current: unknown,
    onPick: (name: string, cx: Context) => void,
    t: ThemeTokens,
  ): Element {
    return SelectList(id, options, current, onPick, t);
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
        id: "model-select",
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
        id: "effort-select",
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
      id: `${id}-select`,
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
        if (e.key === "escape") {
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
    return this.selectList(
      id,
      choices,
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

  checkboxGroup(id: string, t: ThemeTokens): Element {
    const option = this.spec.options[id];
    const on = new Set(this.values[id] as string[]);
    const link = (key: string, label: string, all: boolean) =>
      div()
        .id(key)
        .cursor_pointer()
        .text_size(10)
        .text_color(t.accent)
        .hover((s) => s.opacity(0.7))
        .on_click((_e, cx) => this.setAllCheckboxOptions(id, all, cx))
        .child(label);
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
            el.child(link(`${id}-all`, "all", true)).child(link(`${id}-clear`, "clear", false)),
          ),
      )
      .child(
        this.scrollArea(
          `${id}-list`,
          option.items!.map((item) => {
            const checked = on.has(item.id);
            return this.selectionListItem(`${id}-${item.id}`, t, 0)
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

  editorElements(id: string, t: ThemeTokens): Element[] {
    const option = this.spec.options[id];
    const editor = this.editors[id];
    const json = option.language === "json";
    const mono = (settings()?.font_family ?? "JetBrains Mono") as string;
    const danger = dangerColor();
    const badge = jsonValidationBadge(editor, danger, t);
    const head = h_flex()
      .mx(6)
      .mt(2)
      .gap(8)
      .items_center()
      .child(div().text_size(12).font_medium().text_color(t.foreground).child(option.label))
      .child(div().flex_1())
      .when(json, (el) =>
        el.child(
          h_flex()
            .items_center()
            .justify_center()
            .px(8)
            .h(22)
            .rounded(6)
            .border_1()
            .border_color(badge.border)
            .bg(badge.bg)
            .text_size(10)
            .text_color(badge.color)
            .child(badge.text),
        ),
      )
      .when(!json, (el) =>
        el
          .child(
            div()
              .text_size(10)
              .text_color(editor.dirty ? t.working : t.done)
              .child(editor.dirty ? "Unsaved changes" : "Saved"),
          )
          .child(
            div().text_size(10).text_color(t.muted).child(`${editor.input.value().length} chars`),
          ),
      )
      .child(saveOptionEditorButton(this, id, t));
    return [head, optionEditorInput(editor, t, json, mono, danger)];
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
      else if (option.type === "editor") parts.push(...this.editorElements(id, t));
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
    const fg = on && enabled ? t.accent_foreground : t.foreground;
    let border = t.border;
    if (enabled) border = on ? t.accent : t.input;
    const button = h_flex()
      .w(30)
      .h(24)
      .justify_center()
      .rounded(6)
      .border_1()
      .border_color(border)
      .bg(on && enabled ? t.accent : t.raised)
      .role("button")
      .accessibility_label(`Fast: ${on ? "on" : "off"}`)
      .when(enabled, (el) =>
        el.cursor_pointer().on_click((_e, cx) => {
          this.values.fast = !on;
          this.persistLaunchPreset();
          cx.notify();
        }),
      )
      .when(!enabled, (el) => el.opacity(0.5))
      .child(svg("mods/orca-assets/zap--orca-agent-flyout.svg").size(13).text_color(fg));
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
    const enabled = id === "fast" ? this.fastAvailable() : true;
    let border = t.border;
    if (enabled) border = on ? t.accent : t.input;
    return h_flex()
      .items_center()
      .gap(6)
      .child(div().text_size(9).text_color(t.dim).child(option.label))
      .child(
        h_flex()
          .h(24)
          .px(8)
          .rounded(6)
          .border_1()
          .border_color(border)
          .bg(on && enabled ? t.accent : t.raised)
          .text_size(10)
          .when(enabled, (el) =>
            el.cursor_pointer().on_click((_e, cx) => {
              this.values[id] = !on;
              this.persistLaunchPreset();
              cx.notify();
            }),
          )
          .when(!enabled, (el) => el.opacity(0.5))
          .child(
            div()
              .flex_none()
              .text_color(on && enabled ? t.accent_foreground : t.foreground)
              .child(on ? "ON" : "OFF"),
          ),
      );
  }

  openAgentSettings(): void {
    const p = this.context();
    setShared("agent-manager.open-agent", { key: this.key });
    run("orca-header.agent-settings");
    setShared("orca-agent-flyout", null);
    setShared("orca-tab-dropdown.bounds", null);
    closeOverlay(p.overlay as string);
    closeOverlay(p.menu as string);
  }

  showSettingsShortcut(): boolean {
    return !this.settingsContext;
  }

  resetDefaultsButton(t: ThemeTokens): Element {
    return h_flex()
      .id(
        this.settingsContext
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
      .on_click((_e, cx) => this.resetLaunchDefaults(cx))
      .child(div().text_size(10).text_color(t.muted).child("Reset defaults"))
      .child(
        svg("mods/orca-assets/rotate-ccw--orca-agent-flyout.svg").size(14).text_color(t.muted),
      );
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
          div()
            .id(
              this.settingsContext
                ? AGENT_SETTINGS__OPEN_AGENT_SETTINGS_BUTTON_ID
                : AGENT_LAUNCH_OPTIONS__OPEN_AGENT_SETTINGS_BUTTON_ID,
            )
            .size(26)
            .flex()
            .items_center()
            .justify_center()
            .role("button")
            .accessibility_label("Open " + this.spec.label + " settings")
            .tooltip("Open agent settings on this computer")
            .text_color(t.muted)
            .cursor_pointer()
            .hover((s) => s.text_color(t.foreground))
            .on_click((_e, cx) => {
              cx.stop_propagation();
              this.openAgentSettings();
            })
            .child(svg("mods/orca-assets/bot.svg").size(19)),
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
    if (result.argv && this.settingsContext?.herdrEnv !== false)
      result.argv = ["env", "HERDR_ENV=1", ...result.argv];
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
      if (this.previewKey !== signature || this.commandPreviewGeneration !== generation) return;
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
      .child(this.launchCommandPreview(t, { command, argv, copy }))
      .child(this.settingsLaunchActions(t, { command, argv, enabled }));
  }

  launchCommandPreview(
    t: ThemeTokens,
    {
      command,
      argv,
      copy,
    }: { command: string | null; argv: string[]; copy: PreviewCommand["copy"] },
  ): Element {
    const unavailable = this.error ? "Command preview unavailable." : "Building command…";
    return v_flex()
      .w_full()
      .gap(6)
      .child(
        h_flex()
          .items_center()
          .gap(8)
          .child(div().flex_1().font_semibold().text_color(t.foreground).child("Preview command"))
          .when(Boolean(command), (el) =>
            el.child(copyLaunchCommandButton(this, command, argv, t, copy)),
          ),
      )
      .child(
        div()
          .w_full()
          .p(10)
          .rounded(8)
          .bg(t.surface)
          .border_1()
          .border_color(t.border)
          .font_family((settings()?.font_family ?? "JetBrains Mono") as string)
          .text_size(11)
          .text_color(command ? t.foreground : t.muted)
          .child(command ?? this.previewResult?.error ?? unavailable),
      )
      .when(Boolean(command), (el) =>
        el.child(
          div()
            .text_size(10)
            .text_color(this.settingsContext?.herdrEnv === false ? t.dim : t.done)
            .child(this.settingsContext?.herdrEnv === false ? "HERDR_ENV: not set" : "HERDR_ENV=1"),
        ),
      )
      .when(this.spec.wrap?.after === "opencodeVariant" && Boolean(command), (el) =>
        el.child(
          div()
            .text_size(11)
            .text_color(t.muted)
            .child(
              "OpenCode effort is stored separately as its model variant; it is not an argv flag.",
            ),
        ),
      );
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

  closeFlyoutOverlays(): void {
    const p = props() as { overlay?: string; menu?: string } | null;
    setShared("orca-agent-flyout", null);
    setShared("orca-tab-dropdown.bounds", null);
    if (p?.overlay) closeOverlay(p.overlay);
    if (p?.menu) closeOverlay(p.menu);
  }

  handleMouseDownOut(e: MouseButtonEvent, cx: Context): void {
    const bounds = shared("orca-tab-dropdown.bounds") as {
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
    this.closeFlyoutOverlays();
    cx.stop_propagation();
  }

  handleKeyDown(e: KeyEvent, cx: Context): void {
    if (e.key !== "escape") return;
    this.closeFlyoutOverlays();
    cx.stop_propagation();
  }

  render() {
    const t = themeTokens();
    const sections = sectionsOf(this.spec);
    return v_flex()
      .id(AGENT_LAUNCH_OPTIONS__ROOT_ID)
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
          .bg(t.accent)
          .text_color(t.background)
          .on_click((_e, cx) => this.launch(cx))
          .child(
            svg("mods/orca-assets/square-terminal--orca-agent-flyout.svg").size(16).flex_none(),
          )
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

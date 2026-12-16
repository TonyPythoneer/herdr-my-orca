import { HERDR__COMMAND_ID } from "@/settings/definitions/herdr-commands";
import { run } from "@/app/apis/native/herdr/core-routing";
import {
  PI_THINKING,
  type TemplateValue,
  type OptionSpec,
  type AgentSpec,
  type ModelEntry,
} from "@/settings/definitions/agent-launch-specs";
import {
  piModelLimits,
  supportsCodingModel,
  type ModelInfo,
} from "@/app/apis/providers/model-provider";
import { focusedNewTabArgs } from "@/app/services/tabs/new-tab";
export {
  SPECS,
  PI_THINKING,
  DEFAULT_AGENTS,
  DEFAULT_AGENTS_TEXT,
  DEFAULT_PROMPT,
  type OptionSpec,
  type AgentSpec,
  type ModelEntry,
} from "@/settings/definitions/agent-launch-specs";

type ModelParser = (stdout: string) => ModelEntry[];

export function sectionsOf(spec: AgentSpec) {
  if (spec.ui?.sections) return spec.ui.sections;
  const ids = Object.keys(spec.options);
  const head = ids.filter(
    (id) => spec.options[id].type === "model" || spec.options[id].type === "effort",
  );
  const rest = ids.filter((id) => !head.includes(id));
  return [
    { title: "HARNESS CLI ARGUMENTS", options: head, gap: 4 },
    ...(rest.length ? [{ title: "HARNESS CLI ADVANCED ARGUMENTS", options: rest }] : []),
  ];
}

function fill(template: TemplateValue, vars: Record<string, unknown>): TemplateValue {
  if (typeof template === "string")
    return template.replace(/\{(\w+)\}/g, (_m, name) => String(vars[name] ?? ""));
  if (Array.isArray(template)) return template.map((part) => fill(part, vars));
  if (template && typeof template === "object") {
    if ("json" in template) return JSON.stringify(fill(template.json, vars));
    return Object.fromEntries(
      Object.entries(template).map(([key, part]) => [key, fill(part, vars)]),
    );
  }
  return template;
}

const blank = (value: unknown): boolean =>
  value === undefined || value === null || (typeof value === "string" && value.trim() === "");

function filledArgs(
  template: TemplateValue[] | undefined,
  vars: Record<string, unknown>,
): string[] {
  const filled = fill(template ?? [], vars);
  if (!Array.isArray(filled) || filled.some((item) => typeof item !== "string"))
    throw new TypeError("argument templates must produce strings");
  return filled.filter((item): item is string => typeof item === "string");
}

export function optionArgs(
  option: OptionSpec,
  value: unknown,
  expansions: Record<string, string[]> = {},
): string[] {
  if (option.type === "checklist") {
    const on = new Set(Array.isArray(value) ? value : []);
    return (option.items ?? []).flatMap((item) => {
      if (!on.has(item.id)) return [];
      if (item.expand) return expansions[item.expand] ?? [];
      return filledArgs(item.argv, { id: item.id });
    });
  }
  if (option.type === "toggle") return value ? filledArgs(option.argv, { v: value }) : [];
  if (!option.argv || blank(value) || (option.omit ?? []).includes(value as string | null))
    return [];
  return filledArgs(option.argv, { v: value });
}

export function buildArgv(
  spec: AgentSpec,
  base: string[],
  values: Record<string, unknown>,
  { expansions = {}, skip = [] }: { expansions?: Record<string, string[]>; skip?: string[] } = {},
): string[] {
  const args = spec.launch
    .filter((id) => !skip.includes(id))
    .flatMap((id) => optionArgs(spec.options[id], values[id], expansions));
  if (!spec.wrap) return [...base, ...args];
  const env = Object.entries(spec.wrap.env ?? {}).map(
    ([name, template]) => `${name}=${fill(template, { model: values.model })}`,
  );
  return ["env", ...env, ...base, ...args, ...(spec.wrap.suffix ?? [])];
}

export function isFastModeAvailable(
  spec: AgentSpec,
  providerId: string,
  model: ModelEntry | undefined,
): boolean {
  return Boolean(spec.options.fast) && providerId === "none" && Boolean(model?.fast);
}

export function getAvailableModelsForSource(
  spec: AgentSpec,
  agentKey: string,
  providerId: string,
  models: ModelEntry[] | null,
  record: { models?: string[]; modelInfo?: Record<string, ModelInfo> } | undefined,
): ModelEntry[] | null {
  if (!spec.options.provider || providerId === "none") return models;
  return uniqueModelIds(record?.models)
    .filter((id) =>
      agentKey === "pi"
        ? supportsCodingModel(record?.modelInfo?.[id]) &&
          piModelLimits(record?.modelInfo?.[id]) !== null
        : agentKey !== "opencode" || supportsCodingModel(record?.modelInfo?.[id]),
    )
    .map((id) => ({ id, label: id, efforts: [] }));
}

function uniqueModelIds(models: string[] | undefined): string[] {
  return [...new Set((models ?? []).filter((id) => typeof id === "string" && id))];
}

export function getSelectedModel(
  models: ModelEntry[] | null,
  selectedModelId: string | null,
): ModelEntry | undefined {
  return models?.find((model) => model.id === selectedModelId);
}

export function pickModel(
  models: ModelEntry[],
  wantedId: string | null | undefined,
): ModelEntry | undefined {
  return models.find((model) => model.id === wantedId) ?? models[0];
}

export function filterModelsByGroup(
  models: ModelEntry[],
  group: string | null | undefined,
): ModelEntry[] {
  return models.filter(
    (model) => group === "all" || (model.group ?? (model.free ? "free" : "paid")) === group,
  );
}

export function reconcileProviderId(
  providers: Record<string, unknown>,
  providerId: string,
): string {
  return providerId !== "none" && !providers[providerId] ? "none" : providerId;
}

export function buildCommandPreviewSignature({
  argv,
  values,
  providerId,
  hasSelectedModel,
  herdrEnvEnabled,
  editorValues,
}: {
  argv: string[];
  values: Record<string, unknown>;
  providerId: string;
  hasSelectedModel: boolean;
  herdrEnvEnabled: boolean;
  editorValues: Array<[string, string]>;
}): string {
  return JSON.stringify([
    argv,
    values,
    providerId,
    hasSelectedModel,
    herdrEnvEnabled,
    editorValues,
  ]);
}

const TOP = ["model", "effort"];

export function defaultValues(spec: AgentSpec): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const [id, option] of Object.entries(spec.options)) {
    if (option.type === "checklist") values[id] = [];
    else if (option.type === "toggle") values[id] = option.default ?? false;
    else if (option.type === "editor" || option.type === "select")
      values[id] = option.default ?? "";
  }
  return values;
}

export function readValues(
  spec: AgentSpec,
  saved: Record<string, unknown> = {},
): Record<string, unknown> {
  const values = defaultValues(spec);
  const preset = isRecord(saved.preset) ? saved.preset : {};
  for (const [id, option] of Object.entries(spec.options)) {
    if (TOP.includes(id)) {
      if (typeof saved[id] === "string") values[id] = saved[id];
    } else if (option.type === "checklist") values[id] = readChecklist(option, preset[id]);
    else if (option.type === "toggle") values[id] = preset[id] === true;
    else if (option.type === "select") values[id] = readSelect(id, option, preset, values[id]);
    else if (option.type === "editor") values[id] = readText(preset[id], values[id]);
  }
  return values;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const readText = (stored: unknown, defaultValue: unknown): unknown =>
  typeof stored === "string" ? stored : defaultValue;

function readChecklist(option: OptionSpec, stored: unknown): string[] {
  const known = new Set((option.items ?? []).map((item) => item.id));
  return Array.isArray(stored)
    ? stored.filter((item): item is string => typeof item === "string" && known.has(item))
    : [];
}

function readSelect(
  id: string,
  option: OptionSpec,
  preset: Record<string, unknown>,
  defaultValue: unknown,
): unknown {
  if (id === "advisorModel" && preset.advisor === false) return "none";
  const stored = preset[id];
  const isKept =
    (typeof stored === "string" && option.choices?.includes(stored)) ||
    (option.source && typeof stored === "string");
  return isKept ? stored : defaultValue;
}

export function presetOf(
  spec: AgentSpec,
  values: Record<string, unknown>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(spec.options)
      .filter(
        ([id, option]) =>
          !TOP.includes(id) && ["select", "checklist", "editor", "toggle"].includes(option.type),
      )
      .filter(([id]) => values[id] !== undefined)
      .map(([id, option]) => {
        const value = values[id];
        return [id, option.type === "checklist" && Array.isArray(value) ? [...value] : value];
      }),
  );
}

export function readGroup(
  option: OptionSpec,
  saved: Record<string, unknown> = {},
): string | undefined {
  const groups = option.groups ?? [];
  if (typeof saved.group === "string" && groups.some((group) => group.id === saved.group))
    return saved.group;
  return saved.onlyFree === false ? "all" : option.group;
}

function catalogGroup(model: Record<string, unknown>, free: boolean): string {
  if (model.providerID === "omlx") return "omlx";
  return free ? "free" : "paid";
}

const DEFAULT_EFFORT = "high";

const jsonObject = (stdout: string): Record<string, unknown> => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stdout);
  } catch {
    parsed = JSON.parse(stdout.slice(stdout.indexOf("{"), stdout.lastIndexOf("}") + 1));
  }
  if (!isRecord(parsed)) throw new TypeError("model catalog must be a JSON object");
  return parsed;
};

export const PARSERS: Record<string, ModelParser> = {
  claudeInitialize(stdout: string) {
    for (const line of stdout.split("\n")) {
      let message: unknown;
      try {
        message = JSON.parse(line);
      } catch {
        continue;
      }
      if (!isRecord(message) || message.type !== "control_response") continue;
      const outer = isRecord(message.response) ? message.response : {};
      const response = isRecord(outer.response) ? outer.response : {};
      const models = Array.isArray(response.models) ? response.models.filter(isRecord) : [];
      return models.map((model) => ({
        id: String(model.value ?? ""),
        label: String(model.displayName ?? ""),
        efforts: Array.isArray(model.supportedEffortLevels)
          ? model.supportedEffortLevels.filter(
              (effort): effort is string => typeof effort === "string",
            )
          : [],
        fallbackEffort: DEFAULT_EFFORT,
        fast: Boolean(model.supportsFastMode),
      }));
    }
    throw new Error("claude did not list its models");
  },

  codexCatalog(stdout: string) {
    const models = jsonObject(stdout).models;
    return (Array.isArray(models) ? models.filter(isRecord) : [])
      .filter((model) => model.visibility === "list")
      .map((model) => ({
        id: String(model.slug ?? ""),
        label: String(model.display_name ?? ""),
        efforts: Array.isArray(model.supported_reasoning_levels)
          ? model.supported_reasoning_levels
              .filter(isRecord)
              .map((level) => String(level.effort ?? ""))
          : [],
        fallbackEffort:
          typeof model.default_reasoning_level === "string"
            ? model.default_reasoning_level
            : undefined,
        fast:
          Array.isArray(model.service_tiers) &&
          model.service_tiers.filter(isRecord).some((tier) => tier.id === "priority"),
      }));
  },

  opencodeCatalog(stdout: string) {
    const models = jsonObject(stdout).data;
    return (Array.isArray(models) ? models.filter(isRecord) : [])
      .filter((model) => model.providerID === "opencode" || model.providerID === "omlx")
      .map((model) => {
        const cost = Array.isArray(model.cost) ? model.cost.filter(isRecord) : [];

        const free =
          cost.length > 0 &&
          cost.every((item) => (item.input ?? 0) === 0 && (item.output ?? 0) === 0);
        return {
          id: `${String(model.providerID)}/${String(model.modelID ?? model.id ?? "")}`,
          label: String(model.name ?? model.modelID ?? model.id ?? ""),
          group: catalogGroup(model, free),

          efforts:
            Array.isArray(model.variants) && model.variants.length
              ? ["", ...model.variants.filter(isRecord).map((variant) => String(variant.id ?? ""))]
              : [],
          fallbackEffort: DEFAULT_EFFORT,
          free,
        };
      });
  },

  piTable(stdout: string) {
    const lines = stdout.split("\n").filter((line) => line.trim() !== "");
    const header = lines.findIndex((line) => /^provider\s+model\s/.test(line));
    if (header === -1) return [];
    const at = (word: string) => lines[header].indexOf(word);
    const [provider, model, context, thinking] = ["provider", "model", "context", "thinking"].map(
      at,
    );
    const next = lines[header].indexOf("images");
    return lines.slice(header + 1).flatMap((line): ModelEntry[] => {
      const p = line.slice(provider, model).trim();
      const m = line.slice(model, context).trim();
      if (!p || !m) return [];
      const thinks = line.slice(thinking, next === -1 ? undefined : next).trim() === "yes";

      return [
        {
          id: `${p}/${m}`,
          label: m,
          group: p,
          efforts: thinks ? ["", ...PI_THINKING] : [],
          fallbackEffort: "",
        },
      ];
    });
  },
};

export function parseModels(parser: string, stdout: unknown): ModelEntry[] {
  const parse = PARSERS[parser];
  if (!parse) throw new Error(`no model parser named ${parser}`);
  return parse(String(stdout ?? ""));
}

export function agentDisabledMessage(input: {
  key: string;
  name: string;
  remote: boolean;
  disabled: Set<string>;
}): string | null {
  if (!input.remote && input.disabled.has(input.key))
    return `${input.name} is disabled in Agent Settings.`;
  return null;
}

export function openAgentTab(
  space: { id: string; folder?: string } | undefined,
  argv: string[],
): void {
  const target = focusedNewTabArgs(space);
  run(HERDR__COMMAND_ID.tabNew, {
    space: target.space,
    ...(target.folder ? { folder: target.folder } : {}),
    argv,
  });
}

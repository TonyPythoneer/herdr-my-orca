import {
  SPECS,
  type AgentSpec,
  type OptionSpec,
  type TemplateValue,
} from "../../../config/definitions/agent-launch-specs.js";

function assertTemplate(template: TemplateValue, allowed: readonly string[], path: string): void {
  if (typeof template === "string") {
    for (const [, name] of template.matchAll(/\{([^{}]+)\}/g)) {
      if (!allowed.includes(name)) throw new Error(`${path}: unknown template value {${name}}`);
    }
    return;
  }
  if (Array.isArray(template)) {
    template.forEach((value, index) => assertTemplate(value, allowed, `${path}[${index}]`));
    return;
  }
  if (template && typeof template === "object") {
    for (const [key, value] of Object.entries(template))
      assertTemplate(value, allowed, `${path}.${key}`);
  }
}

export function assertAgentLaunchSpecs(specs: Readonly<Record<string, AgentSpec>> = SPECS): void {
  for (const [agent, spec] of Object.entries(specs)) assertSpec(agent, spec);
}

function assertSpec(agent: string, spec: AgentSpec): void {
  const options = new Set(Object.keys(spec.options));
  const references = [
    ...spec.launch.map((id) => ["launch reference", id] as const),
    ...(spec.ui?.sections ?? []).flatMap((section, index) =>
      section.options.map((id) => [`section ${index}`, id] as const),
    ),
    ...(spec.ui?.rows ?? []).flatMap((row, index) =>
      row.map((id) => [`row ${index}`, id] as const),
    ),
  ];
  for (const [path, id] of references)
    if (!options.has(id)) throw new Error(`${agent}: unknown option ${path} "${id}"`);
  for (const [id, option] of Object.entries(spec.options)) assertOption(agent, id, option);
  for (const [name, value] of Object.entries(spec.wrap?.env ?? {}))
    assertTemplate(value, ["model"], `${agent}.wrap.env.${name}`);
}

function assertOption(agent: string, id: string, option: OptionSpec): void {
  for (const [itemIndex, item] of (option.items ?? []).entries()) {
    if (item.expand && item.argv)
      throw new Error(`${agent}.${id}.items[${itemIndex}]: cannot expand and define argv`);
    for (const [argIndex, arg] of (item.argv ?? []).entries())
      assertTemplate(arg, ["id"], `${agent}.${id}.items[${itemIndex}].argv[${argIndex}]`);
  }
  for (const [argIndex, arg] of (option.argv ?? []).entries())
    assertTemplate(arg, ["v"], `${agent}.${id}.argv[${argIndex}]`);
}

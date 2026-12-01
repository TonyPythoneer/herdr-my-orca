import {
  isFastModeAvailable,
  type AgentSpec,
  type ModelEntry,
} from "../../services/agent-launch/agent-launch.js";

export type ValueState = Record<string, unknown> & { model: string | null; effort?: string | null };

export function selectModelAndEffort(
  values: ValueState,
  spec: AgentSpec,
  providerId: string,
  model: ModelEntry | null | undefined,
  effort?: unknown,
): void {
  if (!model) {
    values.model = null;
    values.effort = null;
    return;
  }
  values.model = model.id;
  const efforts = model.efforts;
  const modelDefaultEffort = efforts.includes(model.fallbackEffort as string)
    ? model.fallbackEffort
    : efforts[0];
  const kept = [effort, values.effort].find((level) => efforts.includes(level as string)) as
    | string
    | null
    | undefined;
  values.effort = kept !== undefined ? kept : modelDefaultEffort;
  if (values.fast && !isFastModeAvailable(spec, providerId, model)) values.fast = false;
}

import { DEEPAI_CODE__APP_ID, deepaiCodeModelRun } from "@/settings/definitions/deepai-code";
import { NEW_TAB_MENU__MODEL_SPECS } from "@/settings/definitions/new-tab-models";
import { withHerdrEnvArgv } from "@/app/services/agent/manager-config";

export function buildLaunchArgv(
  target: { key?: string; run?: string[] },
  model: string | undefined,
  herdrEnv: boolean,
): string[] | undefined {
  const seed = NEW_TAB_MENU__MODEL_SPECS[target.key ?? ""];
  let argv = seed && model && seed.flag ? [...(target.run ?? []), seed.flag, model] : target.run;
  if (target.key === DEEPAI_CODE__APP_ID && model) argv = deepaiCodeModelRun(model);
  return herdrEnv ? withHerdrEnvArgv(argv ?? [], true) : argv;
}

import { NEW_TAB_MENU__MODEL_SPECS } from "../../config/definitions/new-tab-models.js";
import { withHerdrEnvArgv } from "../agent-launch/manager-config.js";

export function buildLaunchArgv(
  target: { key?: string; run?: string[] },
  model: string | undefined,
  herdrEnv: boolean,
): string[] | undefined {
  const seed = NEW_TAB_MENU__MODEL_SPECS[target.key ?? ""];
  const argv = seed && model && seed.flag ? [...(target.run ?? []), seed.flag, model] : target.run;
  return herdrEnv ? withHerdrEnvArgv(argv ?? [], true) : argv;
}

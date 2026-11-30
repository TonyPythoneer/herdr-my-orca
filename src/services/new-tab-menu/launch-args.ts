import { MODELS } from "../../config/definitions/new-tab-models.js";
import { withHerdrEnvArgv } from "../agent-launch/agent-launch.js";

export function buildLaunchArgv(
  target: { key?: string; run?: string[] },
  model: string | undefined,
  herdrEnv: boolean,
): string[] | undefined {
  const seed = MODELS[target.key ?? ""];
  const argv = seed && model && seed.flag ? [...(target.run ?? []), seed.flag, model] : target.run;
  return herdrEnv ? withHerdrEnvArgv(argv ?? [], true) : argv;
}

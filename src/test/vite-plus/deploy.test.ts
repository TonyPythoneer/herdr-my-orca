import { describe, expect, it } from "vite-plus/test";
import { DEPLOY_STEPS, runDeploySteps } from "../../vite-plus/tasks/deploy/deploy.ts";

describe("deploy task ordering", () => {
  it("runs source checks and logic tests before one pack and candidate delivery", () => {
    const invoked: string[] = [];
    runDeploySteps((bin, args) => invoked.push(`${bin} ${args.join(" ")}`));

    expect(invoked).toEqual(DEPLOY_STEPS.map(([bin, args]) => `${bin} ${args.join(" ")}`));
    expect(invoked[0]).toContain("vp lint");
    expect(invoked[1]).toContain("vp test run");
    expect(invoked[2]).toBe("pnpm exec vp run check:config");
    expect(invoked[3]).toBe("pnpm exec vp pack");
    expect(invoked[4]).toBe("pnpm exec vpx src/vite-plus/tasks/deploy/pack-delivery.ts --packed");
  });
});

import { expect, it } from "vite-plus/test";
import { AGENT_DEFINITIONS, AGENT_KEYS } from "../../config/definitions/agent-catalog.js";
import { PROGRAMS } from "../../config/programs.js";

it("lists every host program agent with the default omp program first", () => {
  const hostProgramKeys = AGENT_KEYS.filter((key) => AGENT_DEFINITIONS[key].hostProgram);
  const programKeys = Object.keys(PROGRAMS.programs);
  expect([...programKeys].sort()).toEqual([...hostProgramKeys].sort());
  expect(programKeys[0]).toBe("omp");
  expect(PROGRAMS.programs.omp).toMatchObject({ name: "OMP", run: ["omp"] });
});

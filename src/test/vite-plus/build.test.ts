import { join } from "node:path";
import { expect, it } from "vite-plus/test";
import { deliveryPaths } from "@/vite-plus/tasks/deploy/build";

it("keeps profile deliveries separate from production", () => {
  const root = "/repo";
  expect(deliveryPaths(root, "production")).toEqual({
    typedDir: join(root, ".vite/typed"),
    candidateDir: join(root, ".vite/delivery-candidate"),
    outputDir: join(root, "dist"),
  });
  expect(deliveryPaths(root, "debug")).toEqual({
    typedDir: join(root, ".vite/debug/typed"),
    candidateDir: join(root, ".vite/debug/delivery-candidate"),
    outputDir: join(root, ".vite/debug/dist"),
  });
});

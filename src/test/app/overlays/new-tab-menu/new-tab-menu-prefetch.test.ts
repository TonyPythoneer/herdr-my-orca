import { expect, test, vi } from "vite-plus/test";
import { prefetchNewTabMenu } from "@/app/overlays/new-tab-menu/new-tab-menu-prefetch";
import { MOD__NEW_TAB_MENU_ID } from "@/settings/definitions/mod-ids";

const mocks = vi.hoisted(() => ({
  prefetchRole: vi.fn(),
  warmNewTabMenu: vi.fn(),
}));

vi.mock("@/app/runtime/native-orca", () => ({
  prefetchRole: mocks.prefetchRole,
}));

vi.mock("@/app/overlays/new-tab-menu/new-tab-menu-warm", () => ({
  warmNewTabMenu: mocks.warmNewTabMenu,
}));

test("hover intent prefetches the lazy menu chunk and warms its shared data", async () => {
  prefetchNewTabMenu();
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
  expect(mocks.prefetchRole).toHaveBeenCalledTimes(1);
  expect(mocks.prefetchRole).toHaveBeenCalledWith(MOD__NEW_TAB_MENU_ID);
  expect(mocks.warmNewTabMenu).toHaveBeenCalledTimes(1);
});

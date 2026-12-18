import { MOD__NEW_TAB_MENU_ID } from "@/settings/definitions/mod-ids";

export function prefetchNewTabMenu(): void {
  void import("@/app/runtime/native-orca")
    .then((nativeOrca) => nativeOrca.prefetchRole(MOD__NEW_TAB_MENU_ID))
    .catch(() => undefined);
  void import("@/app/overlays/new-tab-menu/new-tab-menu-warm")
    .then((warm) => warm.warmNewTabMenu())
    .catch(() => undefined);
}

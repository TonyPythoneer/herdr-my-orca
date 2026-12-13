import { View, type AsyncContext, type Context } from "gpui-kit";
import { props } from "herdr";
import { enableCoreRouting } from "@/app/apis/native/herdr/core-routing";
import { readCoreRole, type CoreRole } from "@/settings/definitions/core-mod-roles";
import { MOD__CONTEXT_MENU_ID, MOD__PANE_HEADER_ID } from "@/settings/definitions/mod-ids";
import { roles } from "@/app/main.herdr";

export type CoreRoleView = Pick<View, "init" | "render" | "close">;

type RoleTable = Partial<Record<CoreRole, new () => CoreRoleView>>;

function mountRole(input: unknown): CoreRole | undefined {
  if (typeof input !== "object" || input === null) return;
  if ("role" in input) return readCoreRole(input);
  if ("target" in input && "tab" in input && "overlay" in input) return MOD__CONTEXT_MENU_ID;
  if ("pane" in input && "terminal" in input) return MOD__PANE_HEADER_ID;
}

export default class Orca extends View {
  protected role?: CoreRoleView;

  protected createRole(role: CoreRole): CoreRoleView | undefined {
    const Role = (roles as RoleTable)[role];
    return Role ? new Role() : undefined;
  }

  protected resolveRole(input: unknown): CoreRole | undefined {
    return mountRole(input ?? props());
  }

  protected initRole(
    role: CoreRole,
    input: Parameters<NonNullable<View["init"]>>[0],
    cx: AsyncContext,
  ): void {
    enableCoreRouting();
    this.role = this.createRole(role);
    this.role?.init?.(input, cx);
  }

  init(input: Parameters<NonNullable<View["init"]>>[0], cx: AsyncContext): void {
    const role = this.resolveRole(input);
    if (role) this.initRole(role, input, cx);
  }

  render(cx: Context): ReturnType<View["render"]> {
    return this.role?.render(cx) ?? "Orca: missing or unknown View role";
  }

  protected closeRole(cx: AsyncContext): void | Promise<void> {
    const role = this.role;
    this.role = undefined;
    return role?.close?.(cx);
  }

  close(cx: AsyncContext): void | Promise<void> {
    return this.closeRole(cx);
  }
}

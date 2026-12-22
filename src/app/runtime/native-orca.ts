import { View, type AsyncContext, type Context } from "gpui-kit";
import { props } from "herdr";
import { enableCoreRouting } from "@/app/apis/native/herdr/core-routing";
import { readCoreRole, type CoreRole } from "@/settings/definitions/core-mod-roles";
import {
  MOD__CONTEXT_MENU_ID,
  MOD__HEADER_ID,
  MOD__PANE_HEADER_ID,
} from "@/settings/definitions/mod-ids";
import { prefetchNewTabMenu } from "@/app/overlays/new-tab-menu/new-tab-menu-prefetch";
import { NEW_TAB_MENU__IDLE_PREFETCH_DELAY_MS } from "@/settings/system-settings/new-tab-menu-policy";
import { lazyRoles, roles } from "@/app/main.herdr";
import { refreshProviderRecords } from "@/app/stores/provider/provider-records";

void refreshProviderRecords().catch(() => {});

export type CoreRoleView = Pick<View, "init" | "render" | "close" | "update">;

export type RoleLoader = () => Promise<{ default: new () => CoreRoleView }>;

export const ROLE_LOADING_TEXT = "";

type RoleTable = Partial<Record<CoreRole, new () => CoreRoleView>>;
type LazyRoleTable = Partial<Record<CoreRole, RoleLoader>>;

const prefetchedRoles = new Map<CoreRole, Promise<unknown>>();

export function prefetchRole(role: CoreRole): void {
  const loader = (lazyRoles as LazyRoleTable)[role];
  if (!loader || prefetchedRoles.has(role)) return;
  let loading: Promise<unknown>;
  try {
    loading = loader();
  } catch {
    return;
  }
  prefetchedRoles.set(role, loading);
  loading.catch(() => {
    if (prefetchedRoles.get(role) === loading) prefetchedRoles.delete(role);
  });
}

function mountRole(input: unknown): CoreRole | undefined {
  if (typeof input !== "object" || input === null) return;
  if ("role" in input) return readCoreRole(input);
  if ("target" in input && "tab" in input && "overlay" in input) return MOD__CONTEXT_MENU_ID;
  if ("pane" in input && "terminal" in input) return MOD__PANE_HEADER_ID;
}

export default class Orca extends View {
  protected role?: CoreRoleView;

  private loadFailure?: string;

  private loading = false;

  private closed = false;

  private pendingInput: Parameters<NonNullable<View["init"]>>[0];

  private hasPendingInput = false;

  protected createRole(role: CoreRole): CoreRoleView | undefined {
    const Role = (roles as RoleTable)[role];
    return Role ? new Role() : undefined;
  }

  protected roleLoader(role: CoreRole): RoleLoader | undefined {
    return (lazyRoles as LazyRoleTable)[role];
  }

  protected roleReady(role: CoreRole, view: CoreRoleView): void {
    void role;
    void view;
  }

  protected resolveRole(input: unknown): CoreRole | undefined {
    return mountRole(input ?? props());
  }

  protected initRole(
    role: CoreRole,
    input: Parameters<NonNullable<View["init"]>>[0],
    cx: AsyncContext,
  ): void {
    if (role === MOD__HEADER_ID) {
      cx.timer.after(NEW_TAB_MENU__IDLE_PREFETCH_DELAY_MS, () => {
        if (!this.closed) prefetchNewTabMenu();
      });
    }
    this.closed = false;
    this.loadFailure = undefined;
    enableCoreRouting();
    const loader = this.roleLoader(role);
    if (!loader) {
      this.role = this.createRole(role);
      if (this.role) {
        this.role.init?.(this.takePendingInput(input), cx);
        this.roleReady(role, this.role);
      }
      return;
    }
    this.loading = true;
    cx.spawn(async (taskCx) => {
      let loaded: { default: new () => CoreRoleView };
      try {
        loaded = await loader();
      } catch (error) {
        this.loading = false;
        this.hasPendingInput = false;
        this.pendingInput = undefined;
        if (this.closed) return;
        const message = error instanceof Error ? error.message : String(error);
        this.loadFailure = `Orca: failed to load ${role}: ${message}`;
        taskCx.notify();
        return;
      }
      this.loading = false;
      if (this.closed) return;
      const view = new loaded.default();
      this.role = view;
      view.init?.(this.takePendingInput(input), taskCx);
      this.roleReady(role, view);
      taskCx.notify();
    });
  }

  init(input: Parameters<NonNullable<View["init"]>>[0], cx: AsyncContext): void {
    const role = this.resolveRole(input);
    if (role) this.initRole(role, input, cx);
  }

  update(nextProps: Parameters<NonNullable<View["update"]>>[0]): void {
    if (this.closed) return;
    if (this.role) {
      this.role.update?.(nextProps);
      return;
    }
    this.pendingInput = nextProps;
    this.hasPendingInput = true;
  }

  private takePendingInput(
    input: Parameters<NonNullable<View["init"]>>[0],
  ): Parameters<NonNullable<View["init"]>>[0] {
    if (!this.hasPendingInput) return input;
    const pending = this.pendingInput;
    this.pendingInput = undefined;
    this.hasPendingInput = false;
    return pending;
  }

  render(cx: Context): ReturnType<View["render"]> {
    return (
      this.role?.render(cx) ??
      this.loadFailure ??
      (this.loading ? ROLE_LOADING_TEXT : "Orca: missing or unknown View role")
    );
  }

  protected closeRole(cx: AsyncContext): void | Promise<void> {
    this.closed = true;
    this.loading = false;
    this.hasPendingInput = false;
    this.pendingInput = undefined;
    const role = this.role;
    this.role = undefined;
    return role?.close?.(cx);
  }

  close(cx: AsyncContext): void | Promise<void> {
    return this.closeRole(cx);
  }
}

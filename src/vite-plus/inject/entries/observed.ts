import type { AsyncContext, Context, View } from "gpui-kit";
import type { CoreRole } from "@/settings/definitions/core-mod-roles";
import {
  nextViewInstanceId,
  observeClose,
  observeLifecycle,
  observeViewRender,
  registerViewOwner,
  unregisterViewOwner,
} from "@/vite-plus/inject/observability/recorder";
import Orca, { type CoreRoleView } from "@/app/runtime/native-orca";

export default class ObservedOrca extends Orca {
  private roleId?: CoreRole;
  private instanceId = 0;

  init(input: Parameters<NonNullable<View["init"]>>[0], cx: AsyncContext): void {
    const role = this.resolveRole(input);
    if (!role) return;
    this.roleId = role;
    this.instanceId = nextViewInstanceId();
    observeLifecycle("view.init", role, this.instanceId, () => {
      this.initRole(role, input, cx);
    });
  }

  protected override roleReady(role: CoreRole, view: CoreRoleView): void {
    registerViewOwner(view, role, this.instanceId);
  }

  update(input: Parameters<NonNullable<View["update"]>>[0]): void {
    const role = this.roleId;
    if (!role) return;
    observeLifecycle("view.update", role, this.instanceId, () => super.update(input));
  }

  protected captureRender(
    _roleId: CoreRole,
    _instanceId: number,
    render: () => ReturnType<View["render"]>,
  ): ReturnType<View["render"]> {
    return render();
  }

  protected shouldRecordRender(_roleId: CoreRole): boolean {
    return true;
  }

  protected renderNodeCount(_instanceId: number): number | undefined {
    return undefined;
  }

  protected closeCapture(_instanceId: number): void {}

  render(cx: Context): ReturnType<View["render"]> {
    const role = this.role;
    const roleId = this.roleId;
    if (!role || !roleId) return super.render(cx);
    const instanceId = this.instanceId;
    if (!this.shouldRecordRender(roleId))
      return this.captureRender(roleId, instanceId, () => role.render(cx));
    return observeViewRender(
      roleId,
      instanceId,
      () => this.captureRender(roleId, instanceId, () => role.render(cx)),
      () => this.renderNodeCount(instanceId),
    );
  }

  close(cx: AsyncContext): void | Promise<void> {
    const roleId = this.roleId;
    this.roleId = undefined;
    if (!roleId) return super.close(cx);
    this.closeCapture(this.instanceId);
    unregisterViewOwner(this.role);
    return observeClose(roleId, this.instanceId, () => this.closeRole(cx));
  }
}

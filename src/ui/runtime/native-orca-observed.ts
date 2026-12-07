import type { AsyncContext, Context, View } from "gpui-kit";
import type { CoreRole } from "@/config/definitions/core-mod-roles";
import {
  nextViewInstanceId,
  observeClose,
  observeLifecycle,
  observeViewRender,
  registerViewOwner,
  unregisterViewOwner,
} from "@/observability/recorder";
import Orca from "@/ui/runtime/native-orca";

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
      if (this.role) registerViewOwner(this.role, role, this.instanceId);
    });
  }

  update(_input: Parameters<NonNullable<View["update"]>>[0]): void {
    const role = this.roleId;
    if (!role) return;
    observeLifecycle("view.update", role, this.instanceId, () => undefined);
  }

  render(cx: Context): ReturnType<View["render"]> {
    const role = this.role;
    const roleId = this.roleId;
    if (!role || !roleId) return super.render(cx);
    return observeViewRender(roleId, this.instanceId, () => role.render(cx));
  }

  close(cx: AsyncContext): void | Promise<void> {
    const roleId = this.roleId;
    this.roleId = undefined;
    if (!roleId) return super.close(cx);
    unregisterViewOwner(this.role);
    return observeClose(roleId, this.instanceId, () => this.closeRole(cx));
  }
}

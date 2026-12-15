import type { Task } from "gpui-kit";

export function cancelTask(task: Task): void {
  try {
    task.cancel();
  } catch {}
}

import { props, spaces } from "herdr";
import type { ChangesProps } from "@/app/components/right-sidebar/changes-host";

export function location() {
  const space = (spaces() ?? []).find((s) => s.active);
  return { cwd: space?.folder ?? null, on: space?.machine ?? null, space: space?.id };
}
export const key = (): string => JSON.stringify(location());
export const hostProps = (): ChangesProps | undefined => props();

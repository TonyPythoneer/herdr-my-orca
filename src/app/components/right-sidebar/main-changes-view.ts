import type { ChangesHost } from "@/app/components/right-sidebar/changes-host";

type MainChangesView = Pick<
  ChangesHost,
  "refresh" | "openDiff" | "resolveConflict" | "matchesTarget"
>;

let mainView: MainChangesView | null = null;

export const setMainChangesView = (view: MainChangesView | null): void => {
  mainView = view;
};

export const getMainChangesView = (): MainChangesView | null => mainView;

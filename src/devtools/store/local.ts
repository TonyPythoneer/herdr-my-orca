import { closeOverlay, layout as hostLayout } from "herdr";
import {
  getConsoleEntries,
  subscribeConsoleEntries,
} from "@/devtools/observability/console-capture";
import {
  getObservationRecording,
  subscribeObservationRecording,
  withoutObservation,
} from "@/devtools/observability/recorder";
import { inspectSharedStates } from "@/devtools/observability/shared-state-inspection";
import { getStateWrites, subscribeStateWrites } from "@/devtools/observability/state-writes";
import type {
  DevtoolsActions,
  DevtoolsCollector,
  DevtoolsSource,
  DevtoolsStore,
} from "@/devtools/store/types";

export const NO_ACTIONS: DevtoolsActions = Object.freeze({
  setOverride: () => undefined,
  clearOverrides: () => undefined,
  highlight: () => undefined,
  clearHighlights: () => undefined,
  refreshTargets: () => undefined,
});

function liveLayout(): unknown {
  try {
    return hostLayout();
  } catch {
    return undefined;
  }
}

const LOCAL_SOURCE: DevtoolsSource = Object.freeze({
  consoleEntries: getConsoleEntries,
  subscribeConsole: subscribeConsoleEntries,
  recording: getObservationRecording,
  subscribeRecording: subscribeObservationRecording,
  layout: liveLayout,
  layoutOutlines: true,
  sharedState: inspectSharedStates,
  stateWrites: getStateWrites,
  subscribeStateWrites,
  close: (overlay) => {
    if (overlay) closeOverlay(overlay);
  },
  untracked: withoutObservation,
});

export function createLocalDevtoolsStore(
  collector: DevtoolsCollector,
  actions: DevtoolsActions = NO_ACTIONS,
): DevtoolsStore {
  return { collector, actions, source: LOCAL_SOURCE };
}

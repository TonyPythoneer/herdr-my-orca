import { appHome, checking, exec, readTextFile, writeTextFile } from "herdr";
import { coreModRef } from "@/settings/definitions/core-mod-roles";
import { MOD__CORE_ID, MOD__DEVTOOLS_ID } from "@/settings/definitions/mod-ids";
import type { DevtoolsStore } from "@/devtools/models/types";
import {
  startDevtoolsPublisher,
  stopDevtoolsPublisher,
} from "@/devtools/services/devtools-publisher";
import {
  BRIDGE_ALIVE_MS,
  BRIDGE_FOLDER,
  DEVTOOLS_HOME_SUFFIX,
  jsonWriter,
  readJson,
  reportError,
  timestampOf,
} from "@/devtools/services/devtools-bridge";

async function mustRun(command: string, args: string[]): Promise<void> {
  const result = await exec(command, args);
  if (result.code !== 0) throw new Error(`${command} failed: ${result.stderr}`);
}

async function replaceText(path: string, text: string): Promise<void> {
  await writeTextFile(path, text, await readTextFile(path));
}

async function prepareDevtoolsHome(main: string, home: string, bridge: string): Promise<void> {
  await mustRun("/bin/mkdir", ["-p", `${home}/mods`, `${home}/layouts`, `${home}/themes`, bridge]);
  await mustRun("/bin/rm", ["-rf", `${home}/mods/${MOD__CORE_ID}`]);
  await mustRun("/bin/cp", ["-R", `${main}/mods/${MOD__CORE_ID}`, `${home}/mods/${MOD__CORE_ID}`]);
  await mustRun("/bin/cp", ["-R", `${main}/themes/.`, `${home}/themes/`]);
  await replaceText(
    `${home}/layouts/orca-devtools.json`,
    JSON.stringify(
      {
        id: "root",
        type: "column",
        theme: "orca-dark",
        children: [
          {
            id: "devtools",
            type: "block",
            content: coreModRef(MOD__DEVTOOLS_ID, { remote: true }),
          },
        ],
      },
      null,
      2,
    ),
  );
  const shared = `${home}/shared.json`;
  if ((await readTextFile(shared)) === null)
    await writeTextFile(
      shared,
      JSON.stringify({ layout: "orca-devtools", "frame.welcomed": true }, null, 2),
      null,
    );
}

async function devtoolsAlive(bridge: string): Promise<boolean> {
  const at = timestampOf(await readJson(`${bridge}/devtools.json`));
  return at > Date.now() - BRIDGE_ALIVE_MS;
}

let opening: Promise<void> | undefined;

export function openDevtoolsWindow(store: DevtoolsStore): Promise<void> {
  opening ??= openDevtoolsWindowOnce(store).finally(() => {
    opening = undefined;
  });
  return opening;
}

async function openDevtoolsWindowOnce(store: DevtoolsStore): Promise<void> {
  try {
    const main = appHome();
    const bridge = `${main}/${BRIDGE_FOLDER}`;
    const home = `${main}${DEVTOOLS_HOME_SUFFIX}`;
    if (await devtoolsAlive(bridge)) {
      stopDevtoolsPublisher();
      await jsonWriter(`${bridge}/main.json`)(() => ({ open: false, at: Date.now() }));
      return;
    }
    await prepareDevtoolsHome(main, home, bridge);
    await startDevtoolsPublisher(bridge, store);
    await mustRun("/usr/bin/open", ["-n", "-a", "Herdr", "--env", `HERDR_APP_HOME=${home}`]);
  } catch (error) {
    reportError("Orca DevTools window")(error);
  }
}

export async function resumeDevtoolsWindow(store: DevtoolsStore): Promise<void> {
  if (checking()) return;
  try {
    const bridge = `${appHome()}/${BRIDGE_FOLDER}`;
    if (!(await devtoolsAlive(bridge))) return;
    await startDevtoolsPublisher(bridge, store);
    store.collector.setRecording(true);
    store.actions.refreshTargets();
  } catch (error) {
    reportError("Orca DevTools window")(error);
  }
}

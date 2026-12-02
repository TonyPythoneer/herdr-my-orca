import assert from "node:assert/strict";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "vite-plus/test";
import {
  MOD__AGENT_LAUNCH_OPTIONS_ID,
  MOD__BOTTOM_STATUS_BAR_ID,
} from "../../config/definitions/mod-ids.js";
import { staticAssetSources } from "../../vite-plus/tasks/deploy/static-assets.js";

test("static delivery assets have one src owner per delivered path", () => {
  const root = fileURLToPath(new URL("../../../", import.meta.url));
  const sources = staticAssetSources(root);
  assert.equal(sources.size, 193);
  for (const [output, source] of sources) assert.ok(source.startsWith(join(root, "src/")), output);
  assert.equal(
    sources.get(`mods/${MOD__AGENT_LAUNCH_OPTIONS_ID}/litellm_gateway.py`),
    join(root, "src/services/agent-launch/litellm_gateway.py"),
  );
  assert.equal(
    sources.get(`mods/${MOD__AGENT_LAUNCH_OPTIONS_ID}/gateway_auth.py`),
    join(root, "src/services/agent-launch/gateway_auth.py"),
  );
  assert.equal(
    sources.get(`mods/${MOD__AGENT_LAUNCH_OPTIONS_ID}/gateway_logger.py`),
    join(root, "src/services/agent-launch/gateway_logger.py"),
  );
  assert.equal(
    sources.get(`mods/${MOD__BOTTOM_STATUS_BAR_ID}/claude-statusline.sh`),
    join(root, "src/services/usage/claude-statusline.sh"),
  );
});

# Install Orca for Herdr

Install [Herdr App](https://herdr.dev/download/). Ask an agent to read
`~/.config/herdr-app/AGENTS.md` and add the layout from the
[`distribution` branch](https://github.com/TonyPythoneer/herdr-my-orca/tree/distribution).
Herdr loads the JavaScript in `mods/` directly. Installation requires no Node.js or Vite+.

Check `release-manifest.json` on `distribution` or the ZIP’s accompanying `manifest.json`
for the target Herdr App version.
Back up the existing Herdr configuration before installing or upgrading. Use the host
installation instructions to update Orca-owned files. Preserve personal settings, other
layouts, runtime data and third-party mods. Review and merge the Orca entries you want
from `keys.json`, `programs.json` and `settings.json` into your existing configuration.
Review the command permissions and any approval or sandbox bypass flags in `programs.json`.

Select the Orca layout and open **Agents** to configure your agent CLIs. Claude live quota
is optional and leaves Claude Code's `statusLine` configuration alone.

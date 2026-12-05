import { appHome, exec } from "herdr";
import {
  AGENT_SETTINGS__CURL_MAX_SECONDS,
  AGENT_SETTINGS__CURL_TIMEOUT_MS,
  AGENT_SETTINGS__ICON_MAGIC_CHECK_BYTES,
  AGENT_SETTINGS__PROVIDER_ICON_HTML_MAX_BYTES,
  AGENT_SETTINGS__PROVIDER_ICON_MAX_BYTES,
} from "../../config/system-settings/agent-settings-timeouts.js";
import { iconFromHtml } from "../../apis/agents/codex-provider.js";
import { PROVIDER_ICON_DIR, removeSettingsFile } from "../../stores/agent/settings.js";

const ICO_MAGIC = "00000100";
const IMAGE_MAGIC = ["89504e47", "ffd8ff", ICO_MAGIC];

export async function fetchProviderIconHtml(url: string): Promise<string> {
  try {
    const result = await exec(
      "curl",
      [
        "-q",
        "-fsL",
        "--proto",
        "=https",
        "--proto-redir",
        "=https",
        "--max-time",
        String(AGENT_SETTINGS__CURL_MAX_SECONDS),
        "--max-filesize",
        String(AGENT_SETTINGS__PROVIDER_ICON_HTML_MAX_BYTES),
        url,
      ],
      { timeout: AGENT_SETTINGS__CURL_TIMEOUT_MS },
    );
    return result.code === 0 ? (result.stdout ?? "") : "";
  } catch {
    return "";
  }
}

export async function resolveProviderIconUrl(info: {
  link: string;
  iconUrl: string;
}): Promise<string> {
  const url = new URL(info.link);
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (host === "github.com") {
    const html = await fetchProviderIconHtml(info.link);
    const m = html.match(
      /<img[^>]+data-component="Avatar"[^>]+data-testid="github-avatar"[^>]*src="([^"]+)"/i,
    );
    if (m) return m[1];
    return info.iconUrl;
  }
  const html = await fetchProviderIconHtml(url.origin);
  const fromHtml = iconFromHtml(html, url.origin);
  if (fromHtml) return fromHtml;
  return info.iconUrl;
}

export async function downloadProviderIcon(url: string): Promise<string | null> {
  const dir = `${appHome()}/${PROVIDER_ICON_DIR}`;
  const path = `${dir}/icon-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.png`;
  const partial = `${path}.download`;
  const drop = () => removeSettingsFile(partial);
  try {
    await exec("mkdir", ["-p", dir]);
    const result = await exec(
      "curl",
      [
        "-q",
        "-sL",
        "--proto",
        "=https",
        "--proto-redir",
        "=https",
        "--max-time",
        String(AGENT_SETTINGS__CURL_MAX_SECONDS),
        "--max-filesize",
        String(AGENT_SETTINGS__PROVIDER_ICON_MAX_BYTES),
        "-o",
        partial,
        "-w",
        "\n%{http_code}",
        url,
      ],
      { timeout: AGENT_SETTINGS__CURL_TIMEOUT_MS },
    );
    const text = result.stdout ?? "";
    const status = Number(text.slice(text.lastIndexOf("\n") + 1).trim());
    const head = (
      await exec("xxd", [
        "-p",
        "-l",
        String(AGENT_SETTINGS__ICON_MAGIC_CHECK_BYTES),
        partial,
      ]).catch(() => ({ stdout: "" }))
    ).stdout.trim();
    if (
      result.code !== 0 ||
      status !== 200 ||
      !IMAGE_MAGIC.some((magic) => head.startsWith(magic))
    ) {
      await drop();
      return null;
    }
    if (head.startsWith(ICO_MAGIC)) {
      const converted = await exec("sips", ["-s", "format", "png", partial, "--out", path]);
      await drop();
      return converted.code ? null : path;
    }
    await exec("mv", ["-f", partial, path]);
    return path;
  } catch {
    await drop();
    return null;
  }
}

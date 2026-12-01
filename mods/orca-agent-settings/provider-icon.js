import { AGENT_SETTINGS__CURL_MAX_SECONDS, AGENT_SETTINGS__CURL_TIMEOUT_MS, AGENT_SETTINGS__ICON_MAGIC_CHECK_BYTES, AGENT_SETTINGS__PROVIDER_ICON_HTML_MAX_BYTES, AGENT_SETTINGS__PROVIDER_ICON_MAX_BYTES } from "./agent-settings-timeouts.js";
import { iconFromHtml } from "./codex-provider.js";
import { PROVIDER_ICON_DIR, removeSettingsFile } from "./persistence.js";
import { appHome, exec } from "herdr";

                                               
const ICO_MAGIC = "00000100";
const IMAGE_MAGIC = [
	"89504e47",
	"ffd8ff",
	ICO_MAGIC
];
async function fetchProviderIconHtml(url) {
	try {
		const result = await exec("curl", [
			"-q",
			"-fsL",
			"--proto",
			"=https",
			"--proto-redir",
			"=https",
			"--max-time",
			String(5),
			"--max-filesize",
			String(AGENT_SETTINGS__PROVIDER_ICON_HTML_MAX_BYTES),
			url
		], { timeout: AGENT_SETTINGS__CURL_TIMEOUT_MS });
		return result.code === 0 ? result.stdout ?? "" : "";
	} catch {
		return "";
	}
}
async function resolveProviderIconUrl(info) {
	const url = new URL(info.link);
	if (url.hostname.toLowerCase().replace(/^www\./, "") === "github.com") {
		const m = (await fetchProviderIconHtml(info.link)).match(/<img[^>]+data-component="Avatar"[^>]+data-testid="github-avatar"[^>]*src="([^"]+)"/i);
		if (m) return m[1];
		return info.iconUrl;
	}
	const html = await fetchProviderIconHtml(url.origin);
	const fromHtml = iconFromHtml(html, url.origin);
	if (fromHtml) return fromHtml;
	return info.iconUrl;
}
async function downloadProviderIcon(url) {
	const dir = `${appHome()}/${PROVIDER_ICON_DIR}`;
	const path = `${dir}/icon-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.png`;
	const partial = `${path}.download`;
	const drop = () => removeSettingsFile(partial);
	try {
		await exec("mkdir", ["-p", dir]);
		const result = await exec("curl", [
			"-q",
			"-sL",
			"--proto",
			"=https",
			"--proto-redir",
			"=https",
			"--max-time",
			String(5),
			"--max-filesize",
			String(AGENT_SETTINGS__PROVIDER_ICON_MAX_BYTES),
			"-o",
			partial,
			"-w",
			"\n%{http_code}",
			url
		], { timeout: AGENT_SETTINGS__CURL_TIMEOUT_MS });
		const text = result.stdout ?? "";
		const status = Number(text.slice(text.lastIndexOf("\n") + 1).trim());
		const head = (await exec("xxd", [
			"-p",
			"-l",
			String(8),
			partial
		]).catch(() => ({ stdout: "" }))).stdout.trim();
		if (result.code !== 0 || status !== 200 || !IMAGE_MAGIC.some((magic) => head.startsWith(magic))) {
			await drop();
			return null;
		}
		if (head.startsWith(ICO_MAGIC)) {
			const converted = await exec("sips", [
				"-s",
				"format",
				"png",
				partial,
				"--out",
				path
			]);
			await drop();
			return converted.code ? null : path;
		}
		await exec("mv", [
			"-f",
			partial,
			path
		]);
		return path;
	} catch {
		await drop();
		return null;
	}
}

export { downloadProviderIcon, fetchProviderIconHtml, resolveProviderIconUrl };

// Derived from Herdr App's defaults/mods/new-menu/main.js (Apache-2.0, Copyright Herdr App authors).
// Modified for herdr-orca; see LICENSE and NOTICE.
import { keys, window } from "herdr";
import { shortcutMatchesAction } from "@/settings/definitions/core-mod-command";

// An action's key as the new menu writes it: ⇧⌘O. Read from the bindings, so a rebound key says so.
export function keyOf(action: string): string {
  const k = keys().find((b) => shortcutMatchesAction(b.action, action));
  if (!k?.keys.trim()) return "";
  const mac = window()?.platform === "macos";
  const names = mac
    ? { ctrl: "⌃", alt: "⌥", shift: "⇧", cmd: "⌘", fn: "fn" }
    : { ctrl: "Ctrl", alt: "Alt", shift: "Shift", cmd: "Super", fn: "Fn" };
  const alias: Record<string, string> = {
    secondary: mac ? "cmd" : "ctrl",
    super: "cmd",
    win: "cmd",
  };
  return k.keys
    .trim()
    .split(/\s+/)
    .map((stroke) => {
      const parts = stroke.split("-");
      let key = parts.pop() ?? "";
      if (key === "") {
        key = "-";
        parts.pop();
      }
      const held = new Set(parts.map((m) => alias[m.toLowerCase()] ?? m.toLowerCase()));
      if (/^[A-Z]$/.test(key)) held.add("shift");
      const label =
        key.length === 1 ? key.toUpperCase() : key[0].toUpperCase() + key.slice(1).toLowerCase();
      return [
        ...Object.entries(names)
          .filter(([modifier]) => held.has(modifier))
          .map(([, name]) => name),
        label,
      ].join(mac ? "" : "+");
    })
    .join(" ");
}

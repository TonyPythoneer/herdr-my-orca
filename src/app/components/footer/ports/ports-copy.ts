export const PORTS_COPY = {
  title: "Ports",
  close: "Close",
  unnamedWorkspace: "Workspace",
  accessibleCount: "Ports, {{count}} workspace ports",
  accessibleCountOne: "Ports, {{count}} workspace port",
  tooltipCount: "Ports — {{count}} workspace ports",
  tooltipCountOne: "Ports — {{count}} workspace port",
  tooltipExternal: "Ports — {{count}} workspace ports · {{externalCount}} external",
  tooltipExternalOne: "Ports — {{count}} workspace port · {{externalCount}} external",
  panelCount: "{{value0}} workspace · {{value1}} external",
  externalPorts: "External Ports",
  scanning: "Scanning for workspace ports...",
  noWorkspacePorts: "No workspace ports detected",
  noExternalPorts: "No external ports detected",
  scanUnavailable: "Port scan unavailable on {{value0}}: {{value1}}",
  unknownProcess: "Unknown process",
  openInBrowser: "Open in Browser",
  copy: "Copy {{value0}}",
  goToWorktree: "Go to Worktree",
  stopProcess: "Stop Process",
} as const;

export function fillPortsCopy(template: string, values: Record<string, string | number>): string {
  return template.replace(/{{(\w+)}}/g, (_, key: string) => String(values[key] ?? ""));
}

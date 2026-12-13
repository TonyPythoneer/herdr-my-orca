export const USAGE_STATS__FREEBUFF_SNIPPET = `(() => {
  const unit = { K: 1e3, M: 1e6, B: 1e9 };
  const HOUR_MS = 3_600_000;
  const rows = [];
  const skipped = [];
  for (const el of document.querySelectorAll(".workspace-activity-grid span")) {
    const m = (el.dataset.tooltip ?? "").match(/^(.+?): (.+)$/);
    if (!m || m[2] === "No activity") continue;
    const t = m[2].match(/^([\\d.,]+)\\s*([KMB])? tokens$/);
    const iso = m[1].match(/^(\\d{4})-(\\d{2})-(\\d{2})$/);
    const day = iso ? new Date(+iso[1], +iso[2] - 1, +iso[3]) : new Date(m[1]);
    const tokens = t ? Math.round(Number(t[1].replace(/,/g, "")) * (unit[t[2]] ?? 1)) : NaN;
    if (Number.isNaN(day.getTime()) || !Number.isFinite(tokens)) {
      skipped.push(el.dataset.tooltip);
      continue;
    }
    day.setHours(0, 0, 0, 0);
    const label = \`\${day.getFullYear()}-\${String(day.getMonth() + 1).padStart(2, "0")}-\${String(day.getDate()).padStart(2, "0")}\`;
    rows.push([Math.floor(day.getTime() / HOUR_MS), "freebuff", \`freebuff-\${label}\`, 0, 0, 0, tokens]);
  }
  rows.sort((a, b) => a[0] - b[0]);
  const json = JSON.stringify({ version: 1, agent: "freebuff", exportedAt: Date.now(), rows });
  copy(json);
  console.log(json);
  console.log(\`rows: \${rows.length}, skipped: \${skipped.length}\`, skipped.slice(0, 5));
})();`;

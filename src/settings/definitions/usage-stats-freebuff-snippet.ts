export const USAGE_STATS__FREEBUFF_SNIPPET = `(() => {
  const unit = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 };
  const HOUR_MS = 3_600_000;
  const dayKey = (d) => {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return (
      x.getFullYear() +
      "-" +
      String(x.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(x.getDate()).padStart(2, "0")
    );
  };
  const dayHour = (d) => Math.floor(new Date(d).setHours(0, 0, 0, 0) / HOUR_MS);
  const parseAmount = (text) => {
    const m = String(text ?? "")
      .replace(/,/g, "")
      .replace(/\s*tokens\s*$/i, "")
      .match(/([\\d.]+)\\s*([KMBT])?/i);
    if (!m) return NaN;
    const mult = unit[(m[2] ?? "").toUpperCase()] ?? 1;
    return Math.round(Number(m[1]) * mult);
  };
  const today = new Date();
  const todayHour = dayHour(today);
  const todayLabel = dayKey(today);
  const rows = [];
  for (const el of document.querySelectorAll(".workspace-activity-grid span")) {
    const m = (el.dataset.tooltip ?? "").match(/^(.+?): (.+)$/);
    if (!m || m[2] === "No activity") continue;
    const t = m[2].match(/^([\\d.,]+)\\s*([KMB])? tokens$/);
    if (!t) continue;
    const tokens = parseAmount(m[2]);
    const iso = m[1].match(/^(\\d{4})-(\\d{2})-(\\d{2})$/);
    const day = iso ? new Date(+iso[1], +iso[2] - 1, +iso[3]) : new Date(m[1]);
    if (Number.isNaN(day.getTime()) || !Number.isFinite(tokens)) continue;
    if (dayHour(day) === todayHour) continue;
    rows.push([dayHour(day), "freebuff", "freebuff-" + dayKey(day), 0, 0, 0, tokens]);
  }
  const sevenDayTotal = () => {
    try {
      const node = document.evaluate(
        "/html/body/div[2]/div/div[2]/div[2]/div[1]/section/div/div/div/section[3]/div/div/dl/div[2]/dd",
        document,
        null,
        XPathResult.FIRST_ORDERED_NODE_TYPE,
        null,
      ).singleNodeValue;
      const fromNode = parseAmount(node?.textContent);
      if (Number.isFinite(fromNode) && fromNode > 0) return fromNode;
    } catch {}
    for (const dt of document.querySelectorAll("dt")) {
      if (!/7\\s*day/i.test(dt.textContent ?? "")) continue;
      const dd = dt.parentElement?.querySelector("dd") ?? dt.nextElementSibling;
      const value = parseAmount(dd?.textContent);
      if (Number.isFinite(value) && value > 0) return value;
    }
    return NaN;
  };
  const total7 = sevenDayTotal();
  if (Number.isFinite(total7)) {
    let prior6 = 0;
    for (const row of rows)
      if (row[0] >= todayHour - 6 * 24 && row[0] < todayHour) prior6 += row[6];
    const derived = total7 - prior6;
    if (derived > 0) rows.push([todayHour, "freebuff", "freebuff-" + todayLabel, 0, 0, 0, derived]);
    else console.log("today from 7 day total is not positive: " + derived);
    console.log(
      "today from 7 day total: " +
        derived +
        " (7 day total " +
        total7 +
        " - prior 6 days " +
        prior6 +
        ")",
    );
  } else console.log("today: 7 day total not found, today row omitted");
  const json = JSON.stringify({ version: 1, agent: "freebuff", exportedAt: Date.now(), rows });
  const writeClipboard = async () => {
    if (typeof copy === "function") {
      copy(json);
      return;
    }
    await navigator.clipboard.writeText(json);
  };
  writeClipboard()
    .then(() => {
      console.log("rows: " + rows.length);
      console.log("Freebuff usage copied to clipboard");
    })
    .catch((err) => console.error("Freebuff usage copy failed", err));
})();`;

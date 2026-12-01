const compactFormat = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 2 });
// Fields can be mid-edit (empty or "1."), so anything non-finite shows a dash.
const safe = (fn: (n: number) => string) => (n: number) => (Number.isFinite(n) ? fn(n) : "–");

/** 10M, 8M, 3.2M, 800K */
export const compact = safe((n) => compactFormat.format(n));
export const amount = safe((n) => n.toLocaleString("en-US", { maximumFractionDigits: 6 }));
/** "5 ROOT", "66.50 ROOT": the demo shows money in one currency throughout. */
export const money = (n: number, unit: string) =>
  `${safe((x) => (Number.isInteger(x) ? String(x) : x.toFixed(2)))(n)} ${unit}`;
export const utcDateTime = (ms: number) =>
  `${new Date(ms).toLocaleString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  })} UTC`;

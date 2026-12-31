const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

// "2026-06-21" -> "June 21, 2026"; returns the input unchanged if it isn't an ISO date.
export function formatDate(iso) {
  const [y, m, d] = String(iso || "").split("-").map(Number);
  return y && m && d ? `${MONTHS[m - 1]} ${d}, ${y}` : (iso || "");
}

// 119 -> "119th", 121 -> "121st". 11/12/13 take "th" despite ending in 1/2/3.
function ordinal(n) {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] || "th"}`;
}

// 119 -> "119th Congress · 2025–2026". The Nth Congress opens January 3 of 1789 + 2(N-1)
// and runs two years, so the span is derived rather than stored.
//
// Returns "" for a missing or non-numeric value, and the header then renders nothing.
// That is deliberate: this label comes from meta.json so it describes the DATA on screen,
// and showing no Congress is honest where guessing one from today's date would not be.
export function congressLabel(congress) {
  const n = Number(congress);
  if (!Number.isInteger(n) || n < 1) return "";
  const start = 1789 + 2 * (n - 1);
  return `${ordinal(n)} Congress · ${start}–${start + 1}`;
}

// "2026-11-10" -> "11/10/2026"; empty string if it isn't an ISO date.
export function formatDateNumeric(iso) {
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(iso || "").trim());
  if (!match) return "";
  const [, y, m, d] = match;
  return `${m.padStart(2, "0")}/${d.padStart(2, "0")}/${y}`;
}

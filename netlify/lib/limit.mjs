// Caps how many AI requests visitors can make in total, to protect the free Netlify credits.
// When a cap is reached, the site falls back to its answers without AI.
import { getStore } from "@netlify/blobs";

const PER_DAY = 100;
const PER_MONTH = 400;

export async function withinLimit() {
  const store = getStore({ name: "ai-usage", consistency: "strong" });
  const day = new Date().toISOString().slice(0, 10); // days change at 05:00 Kazakhstan time
  const month = day.slice(0, 7);
  const [d, m] = await Promise.all([store.get(day, { type: "json" }), store.get(month, { type: "json" })]);
  if ((d ?? 0) >= PER_DAY || (m ?? 0) >= PER_MONTH) return false;
  await Promise.all([store.setJSON(day, (d ?? 0) + 1), store.setJSON(month, (m ?? 0) + 1)]);
  return true;
}

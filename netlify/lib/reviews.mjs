// Turns sheet rows into reviews and calculates the figures given to the AI.
import { cleanText } from "./sheet.mjs";

const BRANCHES = ["Центр", "Набережная", "Вокзал"];
const CRITERIA = {
  speed: "скорость",
  politeness: "вежливость",
  cleanliness: "чистота",
  price_value: "цена",
  problem_solving: "решение проблем",
};
const num = (v) => (v === "" ? NaN : Number(v.replace(",", ".")));
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

// Same rules as in index.html: incomplete rows are not counted.
export function toReviews(rows) {
  return rows
    .map((r) => ({
      date: r.date,
      branch: r.branch,
      service: r.service_type,
      time: r.time_of_day,
      scores: Object.keys(CRITERIA).map((k) => num(r[k] ?? "")),
      nps: num(r.nps_score ?? ""),
      sentiment: r.sentiment === "положительный" ? "позитивный" : r.sentiment,
      topic: r.topic,
      comment: cleanText(r.comment).slice(0, 300),
    }))
    .filter(
      (r) =>
        /^(\d{4}-\d\d-\d\d|Date\(\d+,\d+,\d+|\d{1,2}[./]\d{1,2}[./]\d{4})/.test(r.date) &&
        BRANCHES.includes(r.branch) &&
        r.scores.every((v) => v >= 1 && v <= 5) &&
        r.nps >= 0 && r.nps <= 10
    );
}

function line(name, a) {
  const nps = Math.round(
    ((a.filter((r) => r.nps >= 9).length - a.filter((r) => r.nps <= 6).length) / a.length) * 100
  );
  const criteria = Object.values(CRITERIA)
    .map((c, i) => `${c} ${mean(a.map((r) => r.scores[i])).toFixed(2)}`)
    .join(", ");
  const csat = mean(a.map((r) => mean(r.scores))).toFixed(2);
  return `${name}: reviews ${a.length}, CSAT ${csat}, NPS ${nps > 0 ? "+" : ""}${nps}, ${criteria}`;
}

export function statistics(all) {
  const values = (k) => [...new Set(all.map((r) => r[k]).filter(Boolean))];
  const groups = (k) => values(k).map((v) => line(`${k} ${v}`, all.filter((r) => r[k] === v)));
  const counts = (k) => values(k).map((v) => `${v} ${all.filter((r) => r[k] === v).length}`).join(", ");
  return [
    line("ALL", all),
    ...groups("branch"),
    ...groups("service"),
    ...groups("time"),
    `sentiment: ${counts("sentiment")}`,
    `topics: ${counts("topic")}`,
  ].join("\n");
}

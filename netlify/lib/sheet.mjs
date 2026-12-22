// Reads the Google Sheet. If you switch to another sheet, change the ID here
// and SHEET_URL in index.html.
const SHEET_ID = "1UH6SEnyP_n8VFL63PsY2ggXAeM0g5qCC";

// Returns one object per row, for example { branch: "Центр", speed: "5", ... }
export async function readSheet() {
  const res = await fetch(
    `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?sheet=clean_data&headers=1&tqx=out:json`,
    { signal: AbortSignal.timeout(8000) }
  );
  if (!res.ok) throw new Error(`Google Sheet: HTTP ${res.status}`);
  const raw = await res.text();
  const { table } = JSON.parse(raw.slice(raw.indexOf("{"), raw.lastIndexOf("}") + 1));
  const names = table.cols.map((c) => (c.label || "").trim());
  if (!names.includes("comment")) throw new Error('Google Sheet: no "comment" column');
  return table.rows.map((r) =>
    Object.fromEntries(
      names.map((n, i) => [n, String(r.c?.[i]?.v ?? "").replace(/[\t\r\n]+/g, " ").trim()])
    )
  );
}

// Same clean-up as in index.html, so the texts match exactly.
export const cleanText = (s) => s.replace(/[<>]/g, "");

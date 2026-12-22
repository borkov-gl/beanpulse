// Shared helper: sends one request to the Gemini API.
// The key lives only in Netlify's environment variables, never in the web page.

// Each model has its own free quota, so the second one is a backup for the first.
const MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];

export async function askGemini({ system, contents, schema }) {
  const key = process.env.BEANPULSE_GEMINI_KEY;
  if (!key) throw new Error("BEANPULSE_GEMINI_KEY is not set in Netlify");

  let lastError;
  for (const model of MODELS) {
    const generationConfig = { maxOutputTokens: 2048 };
    // The backup model gets no schema, only the JSON description in the prompt,
    // so a problem with the schema option cannot break both attempts.
    if (schema && model === MODELS[0]) {
      generationConfig.responseFormat = { text: { mimeType: "application/json", schema } };
    }
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents,
            generationConfig,
          }),
          signal: AbortSignal.timeout(10000),
        }
      );
      if (!res.ok) {
        throw new Error(`${model}: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
      }
      const data = await res.json();
      const text = (data.candidates?.[0]?.content?.parts || [])
        .filter((p) => !p.thought)
        .map((p) => p.text || "")
        .join("")
        .trim();
      if (!text) throw new Error(`${model}: empty answer`);
      return text;
    } catch (err) {
      console.error(err.message); // visible in Netlify → Logs → Functions
      lastError = err;
    }
  }
  throw lastError;
}

export const LANGS = { ru: "Russian", en: "English", kk: "Kazakh" };

export const json = (body, status = 200) => Response.json(body, { status });

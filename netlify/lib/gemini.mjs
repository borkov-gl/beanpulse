// Shared helper: sends one request to an AI model and returns its text.
//
// 1. Netlify AI Gateway. Netlify itself adds GEMINI_API_KEY and
//    GOOGLE_GEMINI_BASE_URL to the functions, so no Google key is needed.
//    Do NOT create those two variables yourself: that switches the gateway off.
//    Usage is paid from the free monthly Netlify credits.
// 2. Groq (optional backup). Used only if BEANPULSE_GROQ_KEY is set.

const GEMINI_MODELS = ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"];
const GROQ_MODEL = "openai/gpt-oss-20b";

async function post(url, headers, body) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

async function viaNetlify(model, useSchema, { system, contents, schema }) {
  const generationConfig = { maxOutputTokens: 4096 };
  if (schema && useSchema) {
    generationConfig.responseFormat = { text: { mimeType: "application/json", schema } };
  }
  const data = await post(
    `${process.env.GOOGLE_GEMINI_BASE_URL}/v1beta/models/${model}:generateContent`,
    { "x-goog-api-key": process.env.GEMINI_API_KEY },
    { systemInstruction: { parts: [{ text: system }] }, contents, generationConfig }
  );
  return (data.candidates?.[0]?.content?.parts || [])
    .filter((p) => !p.thought)
    .map((p) => p.text || "")
    .join("");
}

async function viaGroq({ system, contents }) {
  const data = await post(
    "https://api.groq.com/openai/v1/chat/completions",
    { Authorization: `Bearer ${process.env.BEANPULSE_GROQ_KEY}` },
    {
      model: GROQ_MODEL,
      reasoning_effort: "low",
      max_completion_tokens: 2000,
      messages: [
        { role: "system", content: system },
        ...contents.map((c) => ({
          role: c.role === "model" ? "assistant" : "user",
          content: c.parts[0].text,
        })),
      ],
    }
  );
  return data.choices?.[0]?.message?.content || "";
}

export async function askGemini(request) {
  const attempts = [];
  if (process.env.GOOGLE_GEMINI_BASE_URL && process.env.GEMINI_API_KEY) {
    // The second try sends no schema, only the JSON description in the prompt.
    GEMINI_MODELS.forEach((m, i) =>
      attempts.push([`Netlify ${m}`, () => viaNetlify(m, i === 0, request)])
    );
  }
  if (process.env.BEANPULSE_GROQ_KEY) {
    attempts.push([`Groq ${GROQ_MODEL}`, () => viaGroq(request)]);
  }
  if (!attempts.length) {
    throw new Error("No AI provider: Netlify AI Gateway is not active and BEANPULSE_GROQ_KEY is not set");
  }

  let lastError;
  for (const [name, run] of attempts) {
    try {
      const text = (await run()).trim();
      if (!text) throw new Error("empty answer");
      return text;
    } catch (err) {
      lastError = new Error(`${name}: ${err.message}`);
      console.error(lastError.message); // visible in Netlify → Logs → Functions
    }
  }
  throw lastError;
}

export const LANGS = { ru: "Russian", en: "English", kk: "Kazakh" };

export const json = (body, status = 200) => Response.json(body, { status });

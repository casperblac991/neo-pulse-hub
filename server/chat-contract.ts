/* Canonical AI contract: request { message, language?, history? },
   response { answer }. Compatibility: requests may instead send
   { prompt } or OpenAI-style { messages: [{ role, content }] } (the last
   user turn becomes `message`, earlier turns become `history`), and
   responses also carry `reply`/`content` aliases of `answer` so older
   clients keep working. New clients must use message/answer. */

export type ChatTurn = { role: "user" | "assistant"; content: string };

const LANGUAGES = ["ar", "en", "es", "fr"];

function cleanTurns(value: unknown): ChatTurn[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry: any) => ({
      role: entry?.role === "assistant" ? ("assistant" as const) : ("user" as const),
      content: String(entry?.content ?? "").trim().slice(0, 1000),
    }))
    .filter((entry) => entry.content);
}

export function parseChatRequest(body: any): {
  message: string;
  language: string;
  history: ChatTurn[];
} | null {
  let message =
    typeof body?.message === "string"
      ? body.message.trim()
      : typeof body?.prompt === "string"
        ? body.prompt.trim()
        : "";
  let history = cleanTurns(body?.history).slice(-6);

  if (!message && Array.isArray(body?.messages)) {
    const turns = cleanTurns(body.messages);
    const lastUserIndex = turns.map((t) => t.role).lastIndexOf("user");
    if (lastUserIndex >= 0) {
      message = turns[lastUserIndex].content;
      if (!history.length) history = turns.slice(0, lastUserIndex).slice(-6);
    }
  }

  message = message.slice(0, 1400);
  if (!message) return null;
  const language = LANGUAGES.includes(body?.language)
    ? body.language
    : /[\u0600-\u06FF]/.test(message)
      ? "ar"
      : "en";
  return { message, language, history };
}

export function chatAnswerResponse(answer: string, extra: Record<string, unknown> = {}) {
  return { success: true, answer, reply: answer, content: answer, ...extra };
}

/* Newsletter contract: explicit marketing consent is mandatory; without it
   nothing is stored and the caller gets a clear 400, never a fake success. */
export function parseSubscribeRequest(
  body: any,
): { email: string; source: string; lang: string } | { error: string; status: number } {
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: "invalid_email", status: 400 };
  }
  if (body?.marketingConsent !== true && body?.consent !== true) {
    return { error: "consent_required", status: 400 };
  }
  const source =
    "neo-" +
    String(body?.source || "website")
      .replace(/[^a-z0-9_-]/gi, "_")
      .slice(0, 60);
  return { email, source, lang: body?.lang === "en" || body?.language === "en" ? "en" : "ar" };
}

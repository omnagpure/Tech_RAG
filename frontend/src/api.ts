import {
  technologies,
  splitHint,
  type Session,
  type Source,
  type Turn,
} from "./catalog";

const base = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
export type Connection = "local" | "cloud" | "offline" | "connecting";

export async function checkMode(signal: AbortSignal): Promise<Connection> {
  try {
    const r = await fetch(base + "/health", {
      signal: AbortSignal.any([signal, AbortSignal.timeout(75000)]),
    });
    const data = await r.json();
    if (r.ok && ["cloud", "local"].includes(data.mode)) return data.mode;
  } catch {
    /* A sleeping backend may take a minute to become available. */
  }
  return "offline";
}

export function requestFor(s: Session, input: string, review: boolean) {
  const { tech: technology, topic, difficulty } = s;
  const history = s.turns
    .filter((t) => !t.error && !t.pending && t.text)
    .slice(-3)
    .map((t) => ({ question: t.input, answer: t.text.slice(0, 1400) }));
  const activity = { technology, topic, difficulty };
  const data =
    s.mode === "ask"
      ? { technology, question: input, history }
      : review
        ? {
            ...activity,
            question: splitHint(s.turns[0].text).task,
            submission: input,
          }
        : activity;
  return { url: base + "/api/" + s.mode + (review ? "/review" : ""), data };
}

type Update = Partial<Pick<Turn, "text" | "sources">>;
export async function readEvents(
  response: Response,
  s: Session,
  update: (value: Update) => void,
) {
  if (!response.ok) {
    const messages: Record<number, string> = {
      413: "The request is too large. Shorten your message or start a new chat.",
      422: "Check your input length and try again.",
      429: "Request limit reached. Please wait a minute before trying again.",
    };
    throw Error(
      messages[response.status] ??
        "The API is unavailable. Check your connection and retry.",
    );
  }
  if (
    !response.body ||
    !response.headers.get("content-type")?.includes("text/event-stream")
  )
    throw Error("No response stream. Check that the backend is running.");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = "",
    text = "",
    hasSources = false;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      pending += chunk.value;
      const events = pending.split(/\r?\n\r?\n/);
      pending = events.pop()!;
      for (const event of events) {
        if (!event.startsWith("data:")) continue;
        const data = JSON.parse(event.slice(5));
        if (data.error) throw Error(data.error);
        if (typeof data.text === "string") {
          text += data.text;
          update({ text });
        }
        if (Array.isArray(data.sources)) {
          const sources: Source[] = data.sources;
          if (
            !sources.every(
              (source) =>
                Number.isInteger(source.id) &&
                technologies[s.tech].topics.some((t) => t.url === source.url),
            )
          )
            throw Error("Could not verify the source links.");
          hasSources = true;
          update({ sources });
        }
        if (data.done && text && hasSources) return;
      }
    }
    throw Error("The response ended early. Try again.");
  } finally {
    await reader.cancel().catch(() => {});
  }
}

export async function send(
  s: Session,
  turn: Turn,
  signal: AbortSignal,
  update: (value: Update) => void,
) {
  const { url, data } = requestFor(s, turn.input, turn.review);
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
    signal: AbortSignal.any([signal, AbortSignal.timeout(120000)]),
  });
  await readEvents(response, s, update);
}

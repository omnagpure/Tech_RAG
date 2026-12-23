import {
  modes,
  technologies,
  type Session,
  type Turn,
  type Tech,
} from "./catalog";

type Mode = "local" | "cloud";
declare const __FOUNDATION_LINKS__: { technology: Tech; url: string }[];
const key = (mode: Mode) => "techlearn:history:v1:" + mode;

export function validSources(tech: Tech, sources: Turn["sources"]) {
  return (
    Array.isArray(sources) &&
    sources.every(
      (source) =>
        Number.isInteger(source.id) &&
        typeof source.title === "string" &&
        typeof source.version === "string" &&
        (technologies[tech].topics.some((t) => t.url === source.url) ||
          __FOUNDATION_LINKS__.some(
            (ref) => ref.technology === tech && ref.url === source.url,
          )),
    )
  );
}

function validSession(s: Session) {
  return (
    typeof s.id === "string" &&
    Object.hasOwn(modes, s.mode) &&
    Object.hasOwn(technologies, s.tech) &&
    typeof s.topic === "string" &&
    ["Beginner", "Intermediate", "Advanced"].includes(s.difficulty) &&
    Array.isArray(s.turns) &&
    s.turns.every(
      (turn) =>
        typeof turn.input === "string" &&
        typeof turn.text === "string" &&
        typeof turn.review === "boolean" &&
        !turn.pending &&
        (turn.error === undefined || typeof turn.error === "string") &&
        validSources(s.tech, turn.sources),
    )
  );
}

export function restore(mode: Mode): Session[] {
  try {
    const sessions = JSON.parse(
      window.sessionStorage.getItem(key(mode)) ?? "[]",
    );
    if (Array.isArray(sessions))
      return sessions.slice(0, 30).filter(validSession);
  } catch {
    // Storage may be disabled or contain an unreadable snapshot.
  }
  return [];
}

export function interrupt(session: Session): Session {
  if (!session.turns.at(-1)?.pending) return session;
  const turns = session.turns.map((t) =>
    t.pending
      ? {
          ...t,
          pending: false,
          text: "",
          sources: [],
          error: "Response stopped.",
        }
      : t,
  );
  return { ...session, turns };
}

export function save(mode: Mode, session: Session, stored: Session[]) {
  const sessions = [
    interrupt(session),
    ...stored.filter((s) => s.id !== session.id),
  ];
  try {
    window.sessionStorage.setItem(
      key(mode),
      JSON.stringify(sessions.slice(0, 30)),
    );
  } catch {
    // Continue in memory when the browser blocks storage or reaches its quota.
  }
}

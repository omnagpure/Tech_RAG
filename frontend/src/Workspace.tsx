import {
  lazy,
  Suspense,
  useRef,
  useState,
  useEffect,
  type KeyboardEvent,
} from "react";
import {
  ArrowUpRight,
  ArrowUp,
  BookOpen,
  Braces,
  Layers,
  ShieldCheck,
  Lightbulb,
  Square,
  RotateCcw,
  ArrowRight,
  ChevronDown,
  CircleAlert,
} from "lucide-react";
import { Handbook, Technology } from "./Graphics";
import {
  modes,
  technologies,
  splitHint,
  type Tech,
  type Session,
  type Turn,
} from "./catalog";
import { groupedSources } from "./Panels";

const Markdown = lazy(() => import("./Markdown"));
const icons = [Braces, Layers, ShieldCheck];

export function Composer({
  tech,
  setTech,
  submit,
  busy,
  stop,
  empty,
}: {
  tech: Tech;
  setTech: (tech: Tech) => void;
  submit: (q: string) => void;
  busy: boolean;
  stop: () => void;
  empty: boolean;
}) {
  const [draft, set] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const valid = draft.trim().length >= 2 && !busy;
  function send() {
    if (!valid) return;
    submit(draft.trim());
    set("");
    input.current?.focus();
  }
  function keyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      send();
    }
  }
  useEffect(() => {
    const el = input.current!;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 160) + "px";
  }, [draft]);
  return (
    <div className={"composer " + (empty ? "" : "follow-up")}>
      <textarea
        id="editor"
        ref={input}
        rows={empty ? 2 : 1}
        maxLength={1200}
        aria-label="Ask a question"
        placeholder={
          empty
            ? "Ask a question about " + technologies[tech].name + "…"
            : "Ask a follow-up…"
        }
        value={draft}
        onChange={(e) => set(e.target.value)}
        onKeyDown={keyDown}
      />
      <div className="flex items-center justify-between gap-2">
        <Technology tech={tech} onChange={setTech} disabled={busy} />
        <div className="flex items-center gap-3">
          {draft.length > 1000 && <small>{draft.length}/1200</small>}
          {busy ? (
            <button
              className="send"
              aria-label="Stop response"
              title="Stop response"
              onClick={stop}
            >
              <Square size={14} fill="currentColor" />
            </button>
          ) : (
            <button
              className="send"
              aria-label="Send question"
              title="Send question (Enter)"
              onClick={send}
              disabled={!valid}
            >
              <ArrowUp size={20} strokeWidth={2.2} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function Welcome({
  tech,
  submit,
}: {
  tech: Tech;
  submit: (q: string) => void;
}) {
  return (
    <section className="suggestions" aria-label="Suggested questions">
      <h2>Suggested questions</h2>
      {technologies[tech].topics.map((topic, i) => {
        const Icon = icons[i];
        return (
          <button key={topic.title} onClick={() => submit(topic.question)}>
            <Icon size={16} />
            <span>{topic.question}</span>
            <ArrowUpRight size={15} />
          </button>
        );
      })}
    </section>
  );
}
export function Heading({ s }: { s: Session }) {
  const chat = s.mode === "ask",
    interview = s.mode === "interview";
  const Icon = modes[s.mode].icon;
  return (
    <header className="intro">
      {chat ? (
        <Handbook />
      ) : (
        <div className="mode-symbol">
          <Icon size={24} />
        </div>
      )}
      <h1>
        {chat
          ? "What do you want to learn?"
          : interview
            ? "Practice an interview"
            : "Solve a coding challenge"}
      </h1>
      <p>
        {chat
          ? "Ask a question and explore the official documentation."
          : interview
            ? "Choose a topic and get one question at a time."
            : "Choose a topic, write your solution and review it."}
      </p>
    </header>
  );
}

export function Setup({
  s,
  patch,
  generate,
  setTech,
}: {
  s: Session;
  patch: (data: Partial<Session>) => void;
  generate: () => void;
  setTech: (t: Tech) => void;
}) {
  return (
    <div className="setup">
      <div className="field">
        <span>Technology</span>
        <Technology tech={s.tech} onChange={setTech} />
      </div>
      <label className="field">
        Topic
        <div className="select-box">
          <select
            id="editor"
            value={s.topic}
            onChange={(e) => patch({ topic: e.target.value })}
          >
            {technologies[s.tech].topics.map((t) => (
              <option key={t.title}>{t.title}</option>
            ))}
          </select>
          <ChevronDown size={16} />
        </div>
      </label>
      <fieldset>
        <legend>Difficulty</legend>
        <div className="difficulty">
          {["Beginner", "Intermediate", "Advanced"].map((level) => (
            <label key={level}>
              <input
                type="radio"
                name="difficulty"
                value={level}
                checked={level === s.difficulty}
                onChange={() => patch({ difficulty: level })}
              />
              <span>{level}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button className="primary" onClick={generate}>
        {s.mode === "interview" ? "Start interview" : "Get exercise"}
        <ArrowRight size={16} />
      </button>
    </div>
  );
}

export function Skeleton() {
  return (
    <div className="skeleton" role="status" aria-label="Preparing response">
      <span />
      <span />
      <span />
    </div>
  );
}

export function Exchange({
  s,
  turn,
  openSources,
  retry,
  local,
}: {
  s: Session;
  turn: Turn;
  openSources: () => void;
  retry?: () => void;
  local: boolean;
}) {
  const chat = s.mode === "ask";
  const practice = s.mode === "practice";
  const { task, hint } =
    practice && !turn.review
      ? splitHint(turn.text)
      : { task: turn.text, hint: "" };
  const sourceCount = groupedSources(turn.sources).length;
  return (
    <article className="exchange">
      {(chat || turn.review) && (
        <div className={"user-message" + (practice ? " submission" : "")}>
          {turn.input}
        </div>
      )}
      <div className="response-by">
        <img width="20" height="20" alt="" src="/mark.svg" />
        {chat
          ? "TechLearn AI"
          : turn.review
            ? local
              ? "Self-review"
              : "Feedback"
            : practice
              ? "Exercise"
              : "Interview question"}
      </div>
      {turn.error ? (
        <div role="alert" className="failure">
          <CircleAlert size={16} />
          <span>{turn.error}</span>
          {retry && (
            <button onClick={retry}>
              <RotateCcw size={14} />
              Retry
            </button>
          )}
        </div>
      ) : (
        <>
          {turn.pending && !task ? (
            <Skeleton />
          ) : (
            <Suspense fallback={<Skeleton />}>
              <Markdown
                text={task}
                sources={turn.sources}
                onSource={openSources}
              />
            </Suspense>
          )}
          {turn.pending && task && (
            <small role="status">Receiving answer…</small>
          )}
          {hint && !turn.pending && (
            <details>
              <summary>
                <Lightbulb size={16} />
                Hint
                <ChevronDown size={14} />
              </summary>
              <Suspense fallback={<Skeleton />}>
                <Markdown
                  text={hint}
                  sources={turn.sources}
                  onSource={openSources}
                />
              </Suspense>
            </details>
          )}
          {sourceCount > 0 && (
            <button className="sources-link" onClick={openSources}>
              <BookOpen size={15} />
              {sourceCount} {sourceCount === 1 ? "source" : "sources"}
              <ArrowUpRight size={14} />
            </button>
          )}
        </>
      )}
    </article>
  );
}

export function ReviewEditor({
  s,
  submit,
  initial = "",
}: {
  s: Session;
  submit: (t: string) => void;
  initial?: string;
}) {
  const [draft, set] = useState(initial);
  const practice = s.mode === "practice";
  function send() {
    if (draft.trim()) submit(draft);
  }
  return (
    <div className="review-editor">
      <label htmlFor="editor">
        {practice ? "Your solution" : "Your answer"}
      </label>
      <textarea
        id="editor"
        className={practice ? "code-input" : ""}
        rows={practice ? 8 : 5}
        spellCheck={!practice}
        placeholder={
          practice ? "Write or paste your code…" : "Explain your reasoning…"
        }
        value={draft}
        maxLength={6500}
        onChange={(e) => set(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            send();
          }
        }}
      />
      <div className="flex items-center justify-between gap-2">
        <small>
          {practice ? "Code is never executed." : draft.length + " / 6500"}
        </small>
        <button className="primary" disabled={!draft.trim()} onClick={send}>
          {practice ? "Review solution" : "Review answer"}
          <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}

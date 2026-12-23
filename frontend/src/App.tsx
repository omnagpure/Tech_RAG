import { useState, useRef, useEffect, useCallback } from "react";
import {
  BookOpen,
  ChevronRight,
  Menu,
  RotateCcw,
  Square,
  X,
} from "lucide-react";
import {
  Navigation,
  Dialog,
  DocsPanel,
  SearchPanel,
  Shortcuts,
} from "./Panels";
import {
  Composer,
  Welcome,
  Heading,
  Setup,
  Exchange,
  ReviewEditor,
} from "./Workspace";
import {
  modes,
  createSession,
  titleOf,
  technologies,
  type Tech,
  type Mode,
  type Session,
  type Turn,
} from "./catalog";
import { checkMode, send, type Connection } from "./api";
import { interrupt, restore, save } from "./history";
import { TechIcon } from "./Graphics";

type Overlay = "nav" | "shortcuts" | "search" | "docs" | null;

function useSmallScreen(query: string) {
  const [matches, set] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const media = matchMedia(query);
    const changed = () => set(media.matches);
    media.addEventListener("change", changed);
    return () => media.removeEventListener("change", changed);
  }, [query]);
  return matches;
}

export default function App() {
  const [session, setSession] = useState(() => createSession("ask", "python"));
  const [stored, setStored] = useState<Session[]>([]);
  const [dark, setDark] = useState(
    () => document.documentElement.dataset.theme === "dark",
  );
  const [collapsed, setCollapsed] = useState(false);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [panel, setPanel] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [connection, setConnection] = useState<Connection>("connecting");
  const [attempt, reconnect] = useState(0);
  const mobile = useSmallScreen("(max-width: 799px)");
  const narrow = useSmallScreen("(max-width: 1159px)");
  const controller = useRef<AbortController | null>(null);
  const interacted = useRef(false);
  const scroller = useRef<HTMLDivElement>(null);
  const { mode, tech, turns } = session;
  const last = turns.at(-1);
  const busy = !!last?.pending;
  const chat = mode === "ask";
  const opened = narrow ? overlay === "docs" : panel;
  const current = turns[selected ?? turns.length - 1];
  const recent = turns.length
    ? [session, ...stored.filter((s) => s.id !== session.id)]
    : stored;
  const Icon = modes[mode].icon;

  useEffect(() => {
    const abort = new AbortController();
    setConnection("connecting");
    checkMode(abort.signal).then((result) => {
      if (abort.signal.aborted) return;
      if (!interacted.current && (result === "cloud" || result === "local")) {
        const [active, ...other] = restore(result);
        if (active) {
          setSession(active);
          setStored(other);
        }
      }
      setConnection(result);
    });
    return () => abort.abort();
  }, [attempt]);
  useEffect(() => {
    if (connection !== "local" && connection !== "cloud") return;
    // Save once at submission and once at completion, never per streamed line.
    if (!busy || !last?.text) save(connection, session, stored);
  }, [connection, session, stored]);
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    try {
      localStorage.setItem("techlearn-theme", dark ? "dark" : "light");
    } catch {
      /* Optional preference */
    }
  }, [dark]);
  useEffect(() => {
    setOverlay(null);
  }, [narrow, mobile]);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (!scroller.current) return;
    const el = scroller.current;
    if (turns.length === 0) el.scrollTop = 0;
    else
      el.lastElementChild
        ?.querySelector("article:last-of-type")
        ?.scrollIntoView?.({ block: "start" });
  }, [session.id, turns.length]);

  function patch(data: Partial<Session>) {
    interacted.current = true;
    setSession((prev) => ({ ...prev, ...data }));
  }

  function openSession(next: Session) {
    setOverlay(null);
    if (next.id === session.id) return;
    controller.current?.abort();
    controller.current = null;
    interacted.current = true;
    setStored(
      recent
        .filter((s) => s.id !== next.id)
        .slice(0, 29)
        .map(interrupt),
    );
    setSelected(null);
    setSession(next);
  }
  function start(next: Mode = mode, nextTech: Tech = tech) {
    openSession(createSession(next, nextTech));
  }
  function newChat() {
    start("ask");
    requestAnimationFrame(() => document.getElementById("editor")?.focus());
  }
  function changeMode(next: Mode) {
    if (next === mode) {
      setOverlay(null);
      return;
    }
    const latest = recent.find((s) => s.mode === next);
    openSession(latest ?? createSession(next, tech));
  }
  function changeTech(next: Tech) {
    if (turns.length) start(mode, next);
    else patch({ tech: next, topic: technologies[next].topics[0].title });
  }
  const toggleNav = useCallback(
    () =>
      mobile
        ? setOverlay((o) => (o === "nav" ? null : "nav"))
        : setCollapsed((c) => !c),
    [mobile],
  );
  function showSources(index: number | null) {
    setSelected(index);
    if (narrow) setOverlay("docs");
    else setPanel(true);
  }
  function close() {
    setOverlay(null);
  }
  function closeSources() {
    setPanel(false);
    close();
    document.querySelector<HTMLButtonElement>(".panel-toggle")?.focus();
  }
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing) return;
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && key === "k") {
        e.preventDefault();
        setOverlay(overlay === "search" ? null : "search");
        return;
      }
      if (overlay) return;
      if (e.key === "Escape" && panel && !narrow) {
        closeSources();
        return;
      }
      if (e.altKey && key === "n") {
        e.preventDefault();
        newChat();
      }
      if (e.altKey && key === "b") {
        e.preventDefault();
        toggleNav();
      }
      if (e.altKey && key === "s") {
        e.preventDefault();
        if (opened) closeSources();
        else showSources(null);
      }
      if (
        e.key === "/" &&
        !e.ctrlKey &&
        !e.metaKey &&
        !(e.target as HTMLElement)?.matches?.("input,textarea,select")
      ) {
        e.preventDefault();
        document.getElementById("editor")?.focus();
      }
    }
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  });

  async function submit(input: string, review = false, retry = false) {
    if (controller.current) return;
    const abort = new AbortController();
    controller.current = abort;
    const past = retry ? turns.slice(0, -1) : turns;
    const turn: Turn = { input, text: "", review, sources: [], pending: true };
    setSelected(null);
    patch({ turns: [...past, turn] });
    if (chat && !turns.length)
      requestAnimationFrame(() =>
        document.getElementById("editor")?.focus({ preventScroll: true }),
      );
    function update(changes: Partial<Turn>) {
      if (controller.current !== abort) return;
      setSession((s) => {
        if (s.id !== session.id) return s;
        const items = [...s.turns];
        items[past.length] = { ...items[past.length], ...changes };
        return { ...s, turns: items };
      });
    }
    try {
      await send({ ...session, turns: past }, turn, abort.signal, update);
      update({ pending: false });
      if (connection === "offline") reconnect((a) => a + 1);
    } catch (err) {
      const error = abort.signal.aborted
        ? "Response stopped."
        : err instanceof TypeError
          ? "Connection lost. Check the backend and retry."
          : err instanceof Error
            ? err.message
            : "Request failed. Please retry.";
      update({ pending: false, error, text: "", sources: [] });
    } finally {
      if (controller.current === abort) controller.current = null;
    }
  }
  const stop = () => controller.current?.abort();
  const navigation = (
    <Navigation
      {...{ session, recent, dark, toggleNav, newChat, openSession }}
      collapsed={!mobile && collapsed}
      toggleTheme={() => setDark((d) => !d)}
      setMode={changeMode}
      search={() => setOverlay("search")}
      help={() => setOverlay("shortcuts")}
    />
  );
  const docs = (
    <DocsPanel
      tech={tech}
      sources={current?.sources ?? []}
      close={closeSources}
    />
  );
  const composer = (
    <Composer
      key={session.id}
      tech={tech}
      setTech={changeTech}
      submit={submit}
      busy={busy}
      stop={stop}
      empty={!last}
    />
  );
  const local = connection === "local";

  return (
    <div className="app-shell">
      <a className="skip" href="#workspace">
        Skip to workspace
      </a>
      {!mobile && navigation}
      <main id="workspace" tabIndex={-1}>
        <div className="topbar">
          {mobile && (
            <button
              className="icon"
              aria-label="Open navigation"
              onClick={toggleNav}
            >
              <Menu size={20} />
            </button>
          )}
          <div className="breadcrumb">
            <Icon size={17} />
            {modes[mode].name}
            {last && (
              <>
                <ChevronRight size={14} />
                <span className="truncate">{titleOf(session)}</span>
              </>
            )}
          </div>
          <div className="tools">
            <span className={"connection " + connection} role="status">
              {connection === "connecting"
                ? "Connecting…"
                : connection === "offline"
                  ? "Offline"
                  : local
                    ? "Local mode"
                    : "Cloud mode"}
            </span>
            <button
              className="panel-toggle"
              aria-label="Toggle sources"
              aria-expanded={opened}
              title="Toggle documentation and sources (Alt S)"
              onClick={() => (opened ? closeSources() : showSources(null))}
            >
              <BookOpen size={16} />
              Sources
            </button>
          </div>
        </div>
        {connection === "offline" && (
          <div className="offline" role="alert">
            Can’t reach the API. Check that FastAPI is running.
            <button onClick={() => reconnect((n) => n + 1)}>
              <RotateCcw size={14} />
              Reconnect
            </button>
          </div>
        )}
        <div ref={scroller} className="workspace-scroll">
          {!last ? (
            <div
              className={"welcome " + (chat ? "" : "activity")}
              key={session.id}
            >
              <Heading s={session} />
              {chat ? (
                <>
                  {composer}
                  <Welcome tech={tech} submit={submit} />
                </>
              ) : (
                <Setup
                  s={session}
                  setTech={changeTech}
                  patch={patch}
                  generate={() => submit(session.topic)}
                />
              )}
            </div>
          ) : (
            <div className="thread" key={session.id}>
              {!chat && (
                <div className="task-meta">
                  <TechIcon tech={tech} />
                  {technologies[tech].name}
                  <ChevronRight size={14} />
                  {session.difficulty}
                  <button className="quiet" onClick={() => start()}>
                    <X size={14} />
                    End session
                  </button>
                </div>
              )}
              {turns.map((t, i) => (
                <Exchange
                  key={i}
                  turn={t}
                  s={session}
                  openSources={() => showSources(i)}
                  retry={
                    i === turns.length - 1
                      ? () => submit(t.input, t.review, true)
                      : undefined
                  }
                  local={local}
                />
              ))}
              {!chat &&
                (busy ? (
                  <button className="quiet" onClick={stop}>
                    <Square size={12} />
                    Stop
                  </button>
                ) : last.error ? (
                  last.review && (
                    <ReviewEditor
                      s={session}
                      initial={last.input}
                      submit={(input) => submit(input, true, true)}
                    />
                  )
                ) : last.review || !last.sources.length ? (
                  <button className="primary" onClick={() => start()}>
                    {mode === "practice" ? "New exercise" : "New interview"}
                  </button>
                ) : (
                  <ReviewEditor
                    s={session}
                    submit={(input) => submit(input, true)}
                  />
                ))}
              <span className="sr-only" role="status">
                {busy
                  ? "Response in progress"
                  : last.error || "Response complete"}
              </span>
            </div>
          )}
        </div>
        {last && chat && (
          <div className="dock">
            {composer}
            <p>
              {local
                ? "Local mode uses study notes. Check the official sources."
                : "Check important details against the cited documentation."}
            </p>
          </div>
        )}
      </main>
      {panel && !narrow && docs}
      {overlay === "nav" && mobile && (
        <Dialog name="Navigation" side="left" close={close}>
          {navigation}
        </Dialog>
      )}
      {overlay === "docs" && narrow && (
        <Dialog name="Documentation" side="right" close={close}>
          {docs}
        </Dialog>
      )}
      {overlay === "search" && (
        <SearchPanel recent={recent} open={openSession} close={close} />
      )}
      {overlay === "shortcuts" && <Shortcuts close={close} />}
    </div>
  );
}

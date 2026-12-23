import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  BookOpen,
  ChevronRight,
  ExternalLink,
  FileText,
  History,
  Keyboard,
  MessageSquare,
  Moon,
  PanelLeft,
  Search,
  SquarePen,
  Sun,
  X,
} from "lucide-react";
import {
  modes,
  technologies,
  titleOf,
  type Session,
  type Mode,
  type Tech,
  type Source,
} from "./catalog";
import { TechIcon } from "./Graphics";

export function Dialog({
  name,
  side,
  children,
  close,
}: {
  name: string;
  side?: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      aria-label={name}
      className={side || "popup"}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="dialog-body">{children}</div>
    </dialog>
  );
}

type NavigationProps = {
  session: Session;
  recent: Session[];
  collapsed: boolean;
  dark: boolean;
  toggleTheme: () => void;
  toggleNav: () => void;
  newChat: () => void;
  setMode: (mode: Mode) => void;
  openSession: (s: Session) => void;
  search: () => void;
  help: () => void;
};

export function Navigation({
  session,
  recent,
  collapsed,
  dark,
  toggleTheme,
  toggleNav,
  newChat,
  setMode,
  openSession,
  search,
  help,
}: NavigationProps) {
  const ThemeIcon = dark ? Sun : Moon;
  return (
    <aside
      className={"sidebar" + (collapsed ? " compact" : "")}
      aria-label="Navigation"
    >
      <div className="brand-row">
        {!collapsed && (
          <div className="brand">
            <img src="/mark.svg" alt="" width={27} height={27} />
            TechLearn <span>AI</span>
          </div>
        )}
        <button
          className="icon"
          onClick={toggleNav}
          aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
          title="Toggle navigation"
        >
          <PanelLeft size={18} />
        </button>
      </div>
      <button
        className="nav-row new-chat"
        title="New chat"
        aria-label="New chat"
        onClick={newChat}
      >
        <SquarePen />
        <span>New chat</span>
        <kbd>Alt N</kbd>
      </button>
      <button
        className="nav-row"
        title="Search sessions"
        aria-label="Search sessions"
        onClick={search}
      >
        <Search />
        <span>Search</span>
        <kbd>Ctrl K</kbd>
      </button>
      <nav aria-label="Workspace">
        <h2 className="eyebrow">Workspace</h2>
        {(Object.keys(modes) as Mode[]).map((mode) => {
          const { name, icon: Icon } = modes[mode];
          return (
            <button
              key={mode}
              className="nav-row"
              title={name}
              aria-label={name}
              aria-current={mode === session.mode ? "page" : undefined}
              onClick={() => setMode(mode)}
            >
              <Icon />
              <span>{name}</span>
            </button>
          );
        })}
      </nav>
      <div className="recent flex-1 min-h-0 overflow-y-auto">
        {!collapsed ? (
          <>
            <h2 className="eyebrow">Recent</h2>
            {recent.length ? (
              recent.map((s) => (
                <button
                  key={s.id}
                  title={titleOf(s)}
                  className={
                    "recent-item" + (s.id === session.id ? " current" : "")
                  }
                  onClick={() => openSession(s)}
                >
                  <MessageSquare size={14} />
                  <span className="truncate">{titleOf(s)}</span>
                </button>
              ))
            ) : (
              <p>Your sessions will appear here.</p>
            )}
          </>
        ) : (
          <button
            className="nav-row"
            title="Recent sessions"
            aria-label="Recent sessions"
            onClick={search}
          >
            <History />
          </button>
        )}
      </div>
      <div className="sidebar-footer">
        <button
          className="nav-row"
          onClick={help}
          title="Keyboard shortcuts"
          aria-label="Keyboard shortcuts"
        >
          <Keyboard />
          <span>Keyboard shortcuts</span>
        </button>
        <button
          className="nav-row"
          onClick={toggleTheme}
          title={dark ? "Light mode" : "Dark mode"}
          aria-label={dark ? "Light mode" : "Dark mode"}
        >
          <ThemeIcon />
          <span>{dark ? "Light mode" : "Dark mode"}</span>
        </button>
      </div>
    </aside>
  );
}

export function SearchPanel({
  recent,
  open,
  close,
}: {
  recent: Session[];
  open: (s: Session) => void;
  close: () => void;
}) {
  const [query, set] = useState("");
  const hits = recent.filter((s) =>
    [titleOf(s), s.tech, s.mode, ...s.turns.map((t) => t.input)].some((field) =>
      field.toLowerCase().includes(query.toLowerCase()),
    ),
  );
  return (
    <Dialog name="Search sessions" close={close}>
      <div className="search-box">
        <Search size={18} />
        <input
          aria-label="Search sessions"
          placeholder="Search sessions…"
          value={query}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && hits.length) open(hits[0]);
          }}
        />
        <Close close={close} />
      </div>
      <div className="search-list">
        {hits.length ? (
          hits.map((s) => (
            <button key={s.id} onClick={() => open(s)}>
              <TechIcon tech={s.tech} />
              <span className="truncate">{titleOf(s)}</span>
              <ChevronRight size={16} />
            </button>
          ))
        ) : (
          <p>
            {query
              ? "No matching sessions."
              : "Your questions and activities will appear here."}
          </p>
        )}
      </div>
    </Dialog>
  );
}
function Close({ close }: { close: () => void }) {
  return (
    <button aria-label="Close" className="icon" onClick={close}>
      <X size={18} />
    </button>
  );
}
export function Shortcuts({ close }: { close: () => void }) {
  return (
    <Dialog name="Keyboard shortcuts" close={close}>
      <div className="panel-heading">
        <Keyboard size={18} /> Keyboard shortcuts
        <Close close={close} />
      </div>
      <div className="shortcuts">
        {[
          ["New chat", "Alt N"],
          ["Search sessions", "Ctrl / ⌘ K"],
          ["Focus the editor", "/"],
          ["Toggle navigation", "Alt B"],
          ["Toggle sources", "Alt S"],
          ["Send a question", "Enter"],
          ["Start a new line", "Shift Enter"],
          ["Submit an answer", "Ctrl / ⌘ Enter"],
          ["Close dialog", "Esc"],
        ].map(([name, key]) => (
          <div key={key}>
            {name}
            <kbd>{key}</kbd>
          </div>
        ))}
      </div>
    </Dialog>
  );
}

export function groupedSources(sources: Source[]) {
  const groups = new Map<string, Source[]>();
  for (const item of sources)
    groups.set(item.url, [...(groups.get(item.url) ?? []), item]);
  return Array.from(groups.values());
}

export function DocsPanel({
  tech,
  sources,
  close,
}: {
  tech: Tech;
  sources: Source[];
  close: () => void;
}) {
  const technology = technologies[tech];
  return (
    <aside className="docs-panel" aria-label="Documentation and citations">
      <div className="panel-heading">
        <BookOpen size={18} /> Sources
        <Close close={close} />
      </div>
      <div className="docs-content">
        <h2>Cited in this answer</h2>
        {!sources.length ? (
          <p>Source links will appear here when an answer cites a passage.</p>
        ) : (
          groupedSources(sources).map((group) => {
            const { url, title } = group[0];
            return (
              <a
                className="source-card"
                href={url}
                target="_blank"
                rel="noreferrer"
                key={url}
              >
                <div>
                  {group.map((s) => (
                    <span key={s.id} className="reference">
                      {s.id}
                    </span>
                  ))}{" "}
                  <small>{new URL(url).hostname}</small>
                  <ExternalLink size={14} />
                </div>
                <strong>
                  {technology.topics.find((t) => t.url === url)?.title || title}
                </strong>
                {[
                  ...new Set(
                    group
                      .map((s) => s.title.split(" · ").slice(1).join(" · "))
                      .filter(Boolean),
                  ),
                ].map((label) => (
                  <p key={label}>{label}</p>
                ))}
              </a>
            );
          })
        )}
        <div className="doc-heading">
          <TechIcon tech={tech} />
          {technology.name} docs <small>{technology.version}</small>
        </div>
        {technology.topics.map((t) => (
          <a
            key={t.title}
            className="doc-link"
            href={t.url}
            target="_blank"
            rel="noreferrer"
          >
            <FileText size={15} />
            <span>{t.title}</span>
            <ExternalLink size={14} />
          </a>
        ))}
      </div>
    </aside>
  );
}

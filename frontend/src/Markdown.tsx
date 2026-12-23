import { Children, isValidElement, useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import { Check, Copy } from "lucide-react";
import type { Source } from "./catalog";

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [status, set] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      set("Copied");
    } catch {
      set("Select text to copy");
    }
    setTimeout(() => set(""), 2000);
  }
  return (
    <button
      type="button"
      className="copy"
      onClick={copy}
      aria-label={label}
      title={label}
    >
      {status === "Copied" ? <Check size={14} /> : <Copy size={14} />}
      <span aria-live="polite">{status || label}</span>
    </button>
  );
}

// Small token scanner for the four teaching languages. React escapes each token.
const keywords = new Set(
  "def class if else elif while for yield import from as in not and or return with try except finally lambda async await raise pass break continue True False None function const var let select distinct count sum avg where inner outer left right full join order by on group having begin rollback commit insert into values create update table as from end null limit asc desc set run copy workdir env cmd expose entrypoint add arg volume git docker print"
    .toLowerCase()
    .split(" "),
);

function tokens(code: string) {
  const pieces = code.split(
    /(#[^\n]*|-- [^\n]*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\b\d+(?:\.\d+)?\b|--?[a-zA-Z-]+|\b[a-zA-Z_]\w*\b)/g,
  );
  return pieces.map((p, i) => {
    if (!i || i % 2 === 0) return p;
    const kind = /^(#|-- )/.test(p)
      ? "comment"
      : /^['"]/.test(p)
        ? "string"
        : /^\d/.test(p)
          ? "number"
          : keywords.has(p.toLowerCase())
            ? "keyword"
            : p.startsWith("-") || pieces[i + 1]?.startsWith("(")
              ? "function"
              : "";
    return kind ? (
      <span key={i} className={"syntax-" + kind}>
        {p}
      </span>
    ) : (
      p
    );
  });
}

function CodeBlock({ children }: { children?: ReactNode }) {
  if (!isValidElement<{ children: string; className?: string }>(children))
    return <pre>{children}</pre>;
  const code = String(children.props.children).replace(/\n$/, "");
  const lang = children.props.className?.replace("language-", "") || "code";
  return (
    <div className="code-block">
      <div className="code-label">
        {lang}
        <CopyButton text={code} label="Copy code" />
      </div>
      <pre tabIndex={0}>
        <code>{tokens(code)}</code>
      </pre>
    </div>
  );
}

export default function Markdown({
  text,
  sources,
  onSource,
}: {
  text: string;
  sources: Source[];
  onSource: () => void;
}) {
  function withRefs(children: ReactNode) {
    return Children.map(children, (child) =>
      typeof child !== "string"
        ? child
        : child.split(/(\[\d+\])/g).map((part, i) => {
            const source = sources.find((s) => part === "[" + s.id + "]");
            return source ? (
              <button
                key={i}
                className="reference"
                title={source.title}
                aria-label={"View source " + source.id}
                onClick={onSource}
              >
                {source.id}
              </button>
            ) : (
              part
            );
          }),
    );
  }
  return (
    <div className="markdown">
      <ReactMarkdown
        skipHtml
        disallowedElements={["img", "a"]}
        unwrapDisallowed
        components={{
          pre: CodeBlock,
          p: ({ children }) => <p>{withRefs(children)}</p>,
          li: ({ children }) => <li>{withRefs(children)}</li>,
          strong: ({ children }) => <strong>{withRefs(children)}</strong>,
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}

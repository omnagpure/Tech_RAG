import { Database, GitBranch, Container, ChevronDown } from "lucide-react";
import { technologies, type Tech } from "./catalog";

// A small technical drawing for the empty workspace.
export function Handbook() {
  return (
    <svg
      className="handbook"
      width="160"
      height="92"
      viewBox="0 0 160 92"
      aria-hidden="true"
      fill="none"
    >
      <defs>
        <pattern id="dots" width="8" height="8" patternUnits="userSpaceOnUse">
          <circle cx="4" cy="4" r=".8" fill="currentColor" />
        </pattern>
      </defs>
      <rect
        x="12"
        y="8"
        width="136"
        height="76"
        fill="url(#dots)"
        opacity=".48"
      />
      <g stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
        <path d="M23 27h6m-3-3v6m102 29h6m-3-3v6M111 11h4m-2-2v4M39 70h4m-2-2v4" />
      </g>
      <g strokeLinejoin="round" strokeWidth="1.6" strokeLinecap="round">
        <path
          d="m48 55 32-18 33 18v8L81 81 48 63Z"
          fill="var(--paper)"
          stroke="#7198ed"
        />
        <path d="m48 55 33 18 32-18M81 73v8" stroke="#7198ed" />
        <path
          d="m48 42 32-18 33 18v9L81 69 48 51Z"
          fill="var(--paper)"
          stroke="#497bef"
        />
        <path d="m48 42 33 18 32-18M81 60v9" stroke="#497bef" />
        <path
          d="m48 29 32-18 33 18v9L81 56 48 38Z"
          fill="var(--paper)"
          stroke="#2856be"
        />
        <path d="m48 29 32-18 33 18-32 18Z" fill="#4476eb" stroke="#2856be" />
        <path d="M81 47v9" stroke="#2856be" />
        <path
          d="m74 24-8 5 8 5m13-10 8 5-8 5"
          stroke="white"
          strokeWidth="2.2"
        />
        <path d="m82 22-3 14" stroke="white" strokeWidth="2" />
        <path d="m97 39 6-3v12l-3-1-3 4Z" fill="#3264e4" stroke="#2856be" />
      </g>
    </svg>
  );
}

export function TechIcon({ tech }: { tech: Tech }) {
  if (tech === "python")
    return (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        aria-hidden="true"
        fillRule="evenodd"
      >
        <path
          fill="#3879ae"
          d="M12 1C7 1 6.5 2.5 6.5 4v2.1H12V7H4.6C2 7 1 9.1 1 12c0 3.1 1.3 5 3.6 5h1v-2.5c0-2 1.7-3.6 3.8-3.6h5.3c1.7 0 2.8-1.1 2.8-2.8V4C17.5 2.2 16 1 12 1ZM9.3 3a1 1 0 1 1 0 2 1 1 0 1 1 0-2Z"
        />
        <path
          fill="#efb832"
          transform="rotate(180 12 12)"
          d="M12 1C7 1 6.5 2.5 6.5 4v2.1H12V7H4.6C2 7 1 9.1 1 12c0 3.1 1.3 5 3.6 5h1v-2.5c0-2 1.7-3.6 3.8-3.6h5.3c1.7 0 2.8-1.1 2.8-2.8V4C17.5 2.2 16 1 12 1ZM9.3 3a1 1 0 1 1 0 2 1 1 0 1 1 0-2Z"
        />
      </svg>
    );
  const Icon = { git: GitBranch, sql: Database, docker: Container }[tech];
  return <Icon className={"tech-" + tech} size={17} aria-hidden />;
}

export function Technology({
  tech,
  onChange,
  disabled = false,
}: {
  tech: Tech;
  onChange: (t: Tech) => void;
  disabled?: boolean;
}) {
  return (
    <label className="technology">
      <TechIcon tech={tech} />
      {technologies[tech].name}
      <ChevronDown size={14} aria-hidden />
      <select
        aria-label="Technology"
        value={tech}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value as Tech)}
      >
        {Object.entries(technologies).map(([key, { name }]) => (
          <option key={key} value={key}>
            {key === "sql" ? "SQL (PostgreSQL)" : name}
          </option>
        ))}
      </select>
    </label>
  );
}

import { MessageSquareText, Mic, SquareTerminal } from "lucide-react";

export const modes = {
  ask: { name: "Ask AI", icon: MessageSquareText },
  interview: { name: "Interview", icon: Mic },
  practice: { name: "Practice", icon: SquareTerminal },
};

export type Mode = keyof typeof modes;
export type Tech = "python" | "sql" | "git" | "docker";
type Topic = { title: string; url: string; question: string };

export const technologies: Record<
  Tech,
  { name: string; version: string; topics: Topic[] }
> = {
  python: {
    name: "Python",
    version: "3.13",
    topics: [
      {
        title: "Lists and comprehensions",
        url: "https://docs.python.org/3.13/tutorial/datastructures.html",
        question: "How do list comprehensions work in Python?",
      },
      {
        title: "Generators and yield",
        url: "https://docs.python.org/3.13/tutorial/classes.html",
        question: "When should I use a generator instead of a list?",
      },
      {
        title: "Exception handling",
        url: "https://docs.python.org/3.13/tutorial/errors.html",
        question: "How do I handle exceptions with try and except?",
      },
    ],
  },
  sql: {
    name: "SQL",
    version: "PostgreSQL 17",
    topics: [
      {
        title: "Joining tables",
        url: "https://www.postgresql.org/docs/17/tutorial-join.html",
        question: "What’s the difference between INNER JOIN and LEFT JOIN?",
      },
      {
        title: "Aggregates and GROUP BY",
        url: "https://www.postgresql.org/docs/17/tutorial-agg.html",
        question: "When should I use HAVING with GROUP BY?",
      },
      {
        title: "Transactions",
        url: "https://www.postgresql.org/docs/17/tutorial-transactions.html",
        question: "How do I roll back a transaction in PostgreSQL?",
      },
    ],
  },
  git: {
    name: "Git",
    version: "",
    topics: [
      {
        title: "Rebase branches",
        url: "https://git-scm.com/docs/git-rebase",
        question: "How do I abort an in-progress Git rebase?",
      },
      {
        title: "Merge branches",
        url: "https://git-scm.com/docs/git-merge",
        question: "What’s the difference between merge and rebase?",
      },
      {
        title: "Restore files",
        url: "https://git-scm.com/docs/git-restore",
        question: "How do I unstage a file without losing my changes?",
      },
    ],
  },
  docker: {
    name: "Docker",
    version: "",
    topics: [
      {
        title: "Dockerfile layers and cache",
        url: "https://docs.docker.com/build/cache/",
        question: "How does Docker’s build cache work?",
      },
      {
        title: "Volumes",
        url: "https://docs.docker.com/engine/storage/volumes/",
        question: "How do I persist data using Docker volumes?",
      },
      {
        title: "Multi-stage builds",
        url: "https://docs.docker.com/build/building/multi-stage/",
        question: "How can multi-stage builds reduce image size?",
      },
    ],
  },
};

export type Source = {
  id: number;
  title: string;
  url: string;
  version: string;
};
export type Turn = {
  input: string;
  text: string;
  sources: Source[];
  review: boolean;
  pending?: boolean;
  error?: string;
};
export type Session = {
  id: string;
  mode: Mode;
  tech: Tech;
  topic: string;
  difficulty: string;
  turns: Turn[];
};
export function createSession(mode: Mode, tech: Tech): Session {
  return {
    id: crypto.randomUUID(),
    mode,
    tech,
    topic: technologies[tech].topics[0].title,
    difficulty: "Beginner",
    turns: [],
  };
}
export function titleOf(s: Session) {
  return s.mode === "ask" ? s.turns[0]?.input || "New chat" : s.topic;
}
export function splitHint(text: string) {
  const [task, hint] = text.split(
    /(?:^|\n)\s*(?:\*\*)?HINT\s*:(?:\*\*)?\s*/i,
    2,
  );
  return { task: task.trimEnd(), hint };
}

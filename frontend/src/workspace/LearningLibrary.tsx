import { useRef, useState, type FormEvent } from "react";
import { BookOpen, CalendarDays, Trash2, ArrowRight } from "lucide-react";
type Entry = {
  id: string;
  kind: "subject" | "note" | "deadline" | "revision";
  title: string;
  body: string;
  date: string;
  done: boolean;
};
const key = "evo.demo.library.v1";
export function clearLibrary() {
  localStorage.removeItem(key);
}
const kinds = ["subject", "note", "deadline", "revision"] as const;
function load(): Entry[] {
  try {
    const a = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(a)
      ? a.filter(
          (x) =>
            x &&
            typeof x.id === "string" &&
            kinds.includes(x.kind) &&
            typeof x.title === "string" &&
            typeof x.body === "string" &&
            typeof x.date === "string" &&
            typeof x.done === "boolean",
        )
      : [];
  } catch {
    return [];
  }
}
export function LearningLibrary({
  compact = false,
  onOpen,
}: {
  compact?: boolean;
  onOpen?: () => void;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [entries, setEntries] = useState(load),
    [kind, setKind] = useState<Entry["kind"]>("note"),
    [title, setTitle] = useState(""),
    [body, setBody] = useState(""),
    [date, setDate] = useState(""),
    [error, setError] = useState(""),
    [editing, setEditing] = useState("");
  function save(next: Entry[]) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setEntries(next);
      setError("");
      return true;
    } catch {
      setError("Device storage unavailable. Changes were not saved.");
      return false;
    }
  }
  function reset() {
    setTitle("");
    setBody("");
    setDate("");
    setEditing("");
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const item = {
      id: editing || crypto.randomUUID(),
      kind,
      title: title.trim(),
      body: body.trim(),
      date: kind === "deadline" || kind === "revision" ? date : "",
      done: entries.find((x) => x.id === editing)?.done || false,
    };
    if (
      save(
        editing
          ? entries.map((x) => (x.id === editing ? item : x))
          : [...entries, item],
      )
    )
      reset();
  }
  const today = new Date();
  const calendarDay = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");
  function due(date: string) {
    const label = new Date(date + "T00:00:00").toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
    return date < calendarDay
      ? "Overdue · " + label
      : date === calendarDay
        ? "Today"
        : label;
  }
  const upcoming = entries
    .filter((x) => !x.done && (x.kind === "deadline" || x.kind === "revision"))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (compact)
    return (
      <section className="panel">
        <div className="eyebrow">LEARNING LIBRARY · THIS DEVICE</div>
        <h2>Subjects and study schedule</h2>
        <p>
          {entries.filter((x) => x.kind === "subject").length} subjects ·{" "}
          {entries.filter((x) => x.kind === "note").length} notes ·{" "}
          {upcoming.length} pending dates
        </p>
        {upcoming.slice(0, 3).map((x) => (
          <p className="date-row" key={x.id}>
            <CalendarDays size={16} /> {due(x.date)} · {x.title}
          </p>
        ))}
        <button className="secondary" onClick={onOpen}>
          Open library <ArrowRight size={16} />
        </button>
      </section>
    );
  return (
    <section className="panel profile learning-library">
      <div>
        <h2>
          <BookOpen size={19} /> Learning library
        </h2>
        <p>
          Notes and dates stay in this browser. Use a question as your note
          title to practise recall.
        </p>
      </div>
      <form ref={form} className="profile" onSubmit={submit}>
        <label>
          Type
          <select
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as Entry["kind"]);
              setDate("");
            }}
          >
            {kinds.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </label>
        <label>
          Title
          <input
            required
            maxLength={160}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label>
          Details
          <textarea
            rows={4}
            maxLength={8000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        </label>
        {(kind === "deadline" || kind === "revision") && (
          <label>
            Date
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
        )}
        <button className="primary" disabled={!title.trim()}>
          {editing ? "Save changes" : "Add to library"}
        </button>
        {editing && (
          <button type="button" className="secondary" onClick={reset}>
            Cancel edit
          </button>
        )}
      </form>
      {error && <p role="alert">{error}</p>}
      {kinds
        .filter((k) => entries.some((x) => x.kind === k))
        .map((k) => (
          <div key={k}>
            <h3>
              {
                {
                  subject: "Subjects",
                  note: "Notes",
                  deadline: "Deadlines",
                  revision: "Revision queue",
                }[k]
              }
            </h3>
            {entries
              .filter((x) => x.kind === k)
              .map((x) => (
                <section className="library-entry" key={x.id}>
                  <strong>{x.title}</strong>
                  {x.date && <p>{x.done ? "Completed" : due(x.date)}</p>}
                  {x.body &&
                    (x.kind === "note" ? (
                      <details>
                        <summary>Reveal note</summary>
                        <p>{x.body}</p>
                      </details>
                    ) : (
                      <p>{x.body}</p>
                    ))}
                  <div className="focus-actions">
                    {(k === "deadline" || k === "revision") && (
                      <button
                        className="secondary"
                        onClick={() =>
                          save(
                            entries.map((y) =>
                              y.id === x.id ? { ...y, done: !y.done } : y,
                            ),
                          )
                        }
                      >
                        {x.done ? "Reopen" : "Mark complete"}
                      </button>
                    )}
                    <button
                      className="secondary"
                      onClick={() => {
                        setEditing(x.id);
                        setKind(x.kind);
                        setTitle(x.title);
                        setBody(x.body);
                        setDate(x.date);
                        form.current?.scrollIntoView({ block: "center" });
                      }}
                    >
                      Edit
                    </button>
                    <button
                      className="icon"
                      aria-label={"Delete " + x.title}
                      onClick={() => {
                        if (
                          window.confirm("Delete this entry?") &&
                          save(entries.filter((y) => y.id !== x.id)) &&
                          editing === x.id
                        )
                          reset();
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </section>
              ))}
          </div>
        ))}
    </section>
  );
}

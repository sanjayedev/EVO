import { useRef, useState, type FormEvent } from "react";
import { BookOpen, CalendarDays, Trash2, ArrowRight } from "lucide-react";
import { kinds, type Entry } from "./course";
import type { Library } from "./useLibrary";
export function LearningLibrary({
  compact = false,
  onOpen,
  library,
  onStudy,
}: {
  compact?: boolean;
  onOpen?: () => void;
  library: Library;
  onStudy: (id: string) => void;
}) {
  const original = useRef("");
  const form = useRef<HTMLFormElement>(null);
  const { entries, busy, save, cloud } = library;
  const [kind, setKind] = useState<Entry["kind"]>("note"),
    [title, setTitle] = useState(""),
    [body, setBody] = useState(""),
    [date, setDate] = useState(""),
    [editing, setEditing] = useState("");
  function reset() {
    setTitle("");
    setBody("");
    setDate("");
    setEditing("");
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || busy) return;
    const old = entries.find((x) => x.id === editing);
    if (editing && (!old || JSON.stringify(old) !== original.current)) {
      window.alert(
        "The saved version changed. Copy your draft before reopening this entry.",
      );
      return;
    }
    if (
      old?.results &&
      old.body !== body.trim() &&
      !confirm("Changing the source resets its practice results. Continue?")
    )
      return;
    const item = {
      ...(old?.results && old.body === body.trim() && kind === "note"
        ? { results: old.results }
        : {}),
      id: editing || crypto.randomUUID(),
      kind,
      title: title.trim(),
      body: body.trim(),
      date: kind === "deadline" || kind === "revision" ? date : "",
      done: entries.find((x) => x.id === editing)?.done || false,
    };
    if (
      await save(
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
        <div className="eyebrow">
          LIBRARY · {cloud ? "ACCOUNT" : "THIS DEVICE"}
        </div>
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
          {cloud
            ? "Your notes, dates and practice results sync to this account."
            : "Notes and dates stay in this browser."}{" "}
          Use a question as your note title to practise recall.
        </p>
      </div>
      <form ref={form} className="profile" onSubmit={submit}>
        <fieldset className="profile" disabled={busy}>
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
              maxLength={50000}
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
          <button className="primary" disabled={busy || !title.trim()}>
            {editing ? "Save changes" : "Add to library"}
          </button>
          {editing && (
            <button type="button" className="secondary" onClick={reset}>
              Cancel edit
            </button>
          )}
        </fieldset>
      </form>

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
                        <p className="source-text">{x.body}</p>
                      </details>
                    ) : (
                      <p className="source-text">{x.body}</p>
                    ))}
                  <div className="focus-actions">
                    {k === "note" && x.body && (
                      <button
                        className="secondary"
                        onClick={() => onStudy(x.id)}
                      >
                        Study this note
                      </button>
                    )}
                    {(k === "deadline" || k === "revision") && (
                      <button
                        className="secondary"
                        disabled={busy}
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
                        original.current = JSON.stringify(x);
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
                      disabled={busy}
                      onClick={async () => {
                        if (
                          window.confirm("Delete this entry?") &&
                          (await save(entries.filter((y) => y.id !== x.id))) &&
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

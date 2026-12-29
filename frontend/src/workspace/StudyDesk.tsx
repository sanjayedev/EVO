import { useState, useEffect, useMemo, useRef } from "react";
import { FileUp, ArrowRight, BookOpen, Check } from "lucide-react";
import {
  cardsFrom,
  normalize,
  findPassages,
  prioritize,
  record,
  dateString,
  schedule,
  type Card,
  type Entry,
} from "./course";
import type { Library } from "./useLibrary";

function Exam({
  note,
  library,
  finish,
}: {
  note: Entry;
  library: Library;
  finish: () => void;
}) {
  const [questions] = useState(() =>
    prioritize(cardsFrom(note.body), note.results).slice(0, 10),
  );
  const [index, setIndex] = useState(0),
    [attempt, setAttempt] = useState(""),
    [feedback, setFeedback] = useState<boolean | null>(null);
  const [misses, setMisses] = useState<Card[]>([]);
  const question = questions[index];
  if (!question)
    return (
      <div className="exam">
        <div className="eyebrow">PRACTICE COMPLETE</div>
        <h2>
          {questions.length - misses.length} of {questions.length} correct
        </h2>
        {misses.length > 0 ? (
          <>
            <p>
              Review these first. Missed questions are due again in 10 minutes.
            </p>
            {misses.map((c) => (
              <p key={c.id}>
                <strong>{c.answer}</strong> · {c.prompt}
              </p>
            ))}
          </>
        ) : (
          <p>
            You answered every question in this set correctly. Try another set
            to practise less familiar material.
          </p>
        )}
        <button className="primary" onClick={finish}>
          Back to material
        </button>
      </div>
    );
  const current = question;
  async function submit(skip = false) {
    if (library.busy || feedback !== null || (!skip && !attempt.trim())) return;
    const ok = !skip && normalize(current.answer) === normalize(attempt);
    const results = {
      ...note.results,
      [current.id]: record(note.results?.[current.id], ok),
    };
    if (
      await library.save(
        library.entries.map((e) => (e.id === note.id ? { ...e, results } : e)),
      )
    ) {
      if (!ok) setMisses((old) => [...old, current]);
      setFeedback(ok);
    }
  }
  return (
    <section className="exam">
      <div className="eyebrow">
        QUESTION {index + 1} / {questions.length} · {note.title}
      </div>
      <progress
        value={index + (feedback !== null ? 1 : 0)}
        max={questions.length}
      />
      <h2>{question.prompt}</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <input
          aria-label="Your answer"
          autoComplete="off"
          maxLength={220}
          disabled={feedback !== null || library.busy}
          placeholder="Your answer"
          value={attempt}
          onChange={(e) => setAttempt(e.target.value)}
        />
        {feedback === null && (
          <div className="focus-actions">
            <button
              className="primary"
              disabled={library.busy || !attempt.trim()}
            >
              Check answer
            </button>
            <button
              className="secondary"
              type="button"
              disabled={library.busy}
              onClick={() => void submit(true)}
            >
              I’m not sure
            </button>
          </div>
        )}
      </form>
      {feedback !== null && (
        <div role="status" className="exam-feedback">
          <strong>
            {feedback ? "Correct" : "Review this answer"} · {question.answer}
          </strong>
          <p>{question.source}</p>
          <small>
            From {note.title} · Page {question.page}
          </small>
          <div className="focus-actions">
            <button
              className="primary"
              onClick={() => {
                setFeedback(null);
                setAttempt("");
                setIndex(index + 1);
              }}
            >
              {index + 1 === questions.length ? "See results" : "Next question"}
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}
      <button
        type="button"
        className="access-link"
        disabled={library.busy}
        onClick={finish}
      >
        End practice
      </button>
    </section>
  );
}

export function StudyDesk({
  library,
  selected,
  select,
}: {
  library: Library;
  selected: string;
  select: (id: string) => void;
}) {
  const { entries, save, busy } = library;
  const [text, setText] = useState(""),
    [title, setTitle] = useState(""),
    [query, setQuery] = useState(""),
    [notice, setNotice] = useState("");
  const [reading, setReading] = useState(false),
    [testing, setTesting] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    setTesting(false);
    setQuery("");
    setNotice("");
  }, [selected]);
  const notes = entries.filter((e) => e.kind === "note" && e.body);
  const note = notes.find((e) => e.id === selected);
  useEffect(() => {
    setTesting(false);
  }, [note?.body]);
  const cards = useMemo(() => cardsFrom(note?.body || ""), [note?.body]);
  const passages = note && query.trim() ? findPassages(note.body, query) : [];
  const missed = cards.filter((c) => note?.results?.[c.id]?.streak === 0);
  const results = Object.values(note?.results ?? {});
  async function upload(f: File) {
    if (text.trim() && !confirm("Replace your unsaved text with this file?"))
      return;
    const ctl = new AbortController();
    controller.current = ctl;
    setNotice("Reading on this device…");
    setReading(true);
    try {
      const { readMaterial } = await import("./importMaterial");
      const result = await readMaterial(
        f,
        (t) => {
          if (!ctl.signal.aborted) setNotice(t);
        },
        ctl.signal,
      );
      if (ctl.signal.aborted) return;
      setText(result.text);
      setTitle(f.name.replace(/\.[^.]+$/, "").slice(0, 160));
      setNotice(
        (result.truncated
          ? "Only the first 30 pages or 50,000 characters are included. "
          : "") +
          (result.scanned
            ? "Check the recognized text for mistakes, especially handwriting."
            : "Check your text before saving."),
      );
    } catch (e) {
      if (!ctl.signal.aborted)
        setNotice(
          e instanceof Error &&
            /^(Choose|No readable|Text recognition)/.test(e.message)
            ? e.message
            : "Could not read this file. Try an unlocked PDF, a clear photo or pasted text.",
        );
    } finally {
      if (controller.current === ctl) setReading(false);
    }
  }
  async function create() {
    if (!title.trim() || !text.trim() || busy) return;
    const item: Entry = {
      id: crypto.randomUUID(),
      kind: "note",
      title: title.trim(),
      body: text.trim(),
      date: "",
      done: false,
    };
    if (await save([item, ...entries])) {
      setTitle("");
      setText("");
      select(item.id);
    }
  }
  return (
    <section className="panel profile study-desk">
      {!testing && (
        <>
          <div>
            <h2>
              <BookOpen size={20} /> Study my material
            </h2>
            <p>
              {library.cloud
                ? "Files are read on this device. Saving syncs extracted text and quiz progress to your account."
                : "Files are read on this device. Saved text and results stay in this browser."}
            </p>
          </div>
          {notes.length > 0 && (
            <label>
              Study material
              <select
                value={note?.id || ""}
                disabled={reading}
                onChange={(e) => select(e.target.value)}
              >
                <option value="">Add material…</option>
                {notes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      )}
      {note ? (
        testing ? (
          <Exam
            key={note.id}
            note={note}
            library={library}
            finish={() => setTesting(false)}
          />
        ) : (
          <>
            <div className="exam">
              <div className="eyebrow">ACTIVE RECALL</div>
              <h2>{cards.length} practice questions</h2>
              {results.length > 0 && (
                <p>
                  {results.length} attempted · {missed.length} to revisit ·{" "}
                  {results.filter((r) => r.due <= Date.now()).length} due
                </p>
              )}
              {missed.length > 0 && (
                <details>
                  <summary>Review missed answers</summary>
                  {missed.map((c) => (
                    <p key={c.id}>
                      {c.answer} · {c.prompt}
                    </p>
                  ))}
                </details>
              )}
              <p>
                {cards.length
                  ? "Up to ten questions, starting with due reviews and unseen material. Type the missing word or the exact answer from your notes."
                  : "Use complete sentences or write one question :: answer per line. Edit this note in Library."}
              </p>
              <button
                className="primary"
                disabled={!cards.length || busy}
                onClick={() => setTesting(true)}
              >
                Start practice <ArrowRight size={16} />
              </button>
            </div>
            <label>
              Find answers in my notes
              <input
                placeholder="Search for a concept or ask a question"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                maxLength={240}
              />
            </label>
            {query.trim() && (
              <div aria-live="polite">
                {passages.length ? (
                  passages.map((p, i) => (
                    <blockquote key={i}>
                      <small>
                        Page {p.page} · {note.title}
                      </small>
                      <p>{p.source}</p>
                    </blockquote>
                  ))
                ) : (
                  <p>No matching passage. Try a term used in your material.</p>
                )}
              </div>
            )}
            <details>
              <summary>Read source text</summary>
              <p className="source-text">{note.body}</p>
            </details>
            <button className="secondary" onClick={() => select("")}>
              Add another source
            </button>
          </>
        )
      ) : (
        <>
          <input
            hidden
            ref={file}
            type="file"
            aria-label="Import material"
            accept=".pdf,.txt,.md,.png,.jpg,.jpeg,.webp"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void upload(f);
            }}
          />
          {reading && (
            <button
              className="secondary"
              onClick={() => {
                controller.current?.abort();
                setNotice("Import cancelled.");
                setReading(false);
              }}
            >
              Cancel import
            </button>
          )}
          <button
            className="secondary import-file"
            disabled={reading}
            onClick={() => file.current?.click()}
          >
            <FileUp size={18} /> Import PDF, image or text
          </button>
          <small>
            Up to 20 MB · First 30 PDF pages · English image recognition works
            best with printed text.
          </small>
          {notice && <p role="status">{notice}</p>}
          <label>
            Material title
            <input
              disabled={reading || busy}
              maxLength={160}
              placeholder="e.g. Economics · Unit 1"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label>
            Source text
            <textarea
              disabled={reading || busy}
              rows={7}
              maxLength={50000}
              placeholder={
                "Paste a chapter or write your own questions.\n\nWhat is the capital of Japan? :: Tokyo"
              }
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <small>{text.length.toLocaleString()} / 50,000 characters</small>
          <button
            className="primary"
            disabled={reading || busy || !text.trim() || !title.trim()}
            onClick={create}
          >
            Save and study <ArrowRight size={16} />
          </button>
        </>
      )}
    </section>
  );
}

export function Syllabus({ library }: { library: Library }) {
  const [title, setTitle] = useState(""),
    [text, setText] = useState(""),
    [exam, setExam] = useState(""),
    [saved, setSaved] = useState("");
  const items = schedule(text, exam);
  async function submit() {
    const batch: Entry[] = items.map(({ title: topic, date }) => ({
      id: crypto.randomUUID(),
      kind: "revision",
      title: topic,
      body: "Study for " + title.trim(),
      date,
      done: false,
    }));
    batch.push({
      id: crypto.randomUUID(),
      kind: "deadline",
      title: title.trim(),
      body: "Exam",
      date: exam,
      done: false,
    });
    if (await library.save([...library.entries, ...batch])) {
      setSaved(
        "Saved " +
          items.length +
          " study sessions and the exam date in Library.",
      );
      setTitle("");
      setText("");
      setExam("");
    }
  }
  return (
    <section className="panel profile study-desk">
      <div>
        <h2>Plan from a syllabus</h2>
        <p>
          Split your topics across the days before your exam, starting today.
          Put difficult topics first.
        </p>
      </div>
      <label>
        Exam name
        <input
          maxLength={160}
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setSaved("");
          }}
        />
      </label>
      <label>
        Exam date
        <input
          type="date"
          min={dateString(new Date())}
          value={exam}
          onChange={(e) => setExam(e.target.value)}
        />
      </label>
      <label>
        Syllabus topics
        <textarea
          rows={6}
          value={text}
          maxLength={10000}
          placeholder="One topic per line, up to 60 topics"
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      {text.trim() && exam && !items.length && (
        <p role="alert">
          Choose today or later and enter 1–60 topics of up to 160 characters
          each.
        </p>
      )}
      {items.length > 0 && (
        <div className="plan-preview">
          {items.map((i) => (
            <p key={i.title}>
              <small>{i.date}</small> {i.title}
            </p>
          ))}
        </div>
      )}
      <button
        className="primary"
        disabled={library.busy || !items.length || !title.trim()}
        onClick={submit}
      >
        <Check size={16} />
        Save schedule
      </button>
      {saved && <p role="status">{saved}</p>}
    </section>
  );
}

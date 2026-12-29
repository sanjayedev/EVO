import { useState } from "react";
import type { Workspace } from "./model";
export function Study({
  state,
  onTask,
  busy,
}: {
  state: Workspace;
  busy: boolean;
  onTask: (title: string) => Promise<boolean>;
}) {
  const [notice, setNotice] = useState("");
  const [topic, setTopic] = useState("");
  const [notes, setNotes] = useState("");
  const [reflection, setReflection] = useState("");
  return (
    <section className="panel profile">
      <h2>Learning studio</h2>
      <p>
        Choose a topic, recall what you know, then identify what to practise
        next. Your draft lasts until you reload, clear the workspace or leave
        this session.
      </p>
      <label>
        Topic
        <input
          maxLength={120}
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder={state.goal || "Topic to study"}
        />
      </label>
      <label>
        Explain the topic in your own words
        <textarea
          rows={5}
          maxLength={4000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </label>
      <label>
        What is still unclear?
        <textarea
          rows={3}
          maxLength={1000}
          value={reflection}
          onChange={(e) => setReflection(e.target.value)}
        />
      </label>
      <small>
        The task includes your topic and question, up to 180 characters. Your
        explanation stays in this tab.
      </small>
      <button
        className="primary"
        disabled={busy || !(topic.trim() || state.goal)}
        onClick={async () => {
          setNotice("");
          if (
            await onTask(
              (
                "Practise " +
                (topic.trim() || state.goal) +
                (reflection.trim() ? " · " + reflection.trim() : "")
              ).slice(0, 180),
            )
          )
            setNotice("Practice task added.");
        }}
      >
        Add practice task
      </button>
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
export function nextMove(state: Workspace) {
  if (!state.level) return "Choose your learning level";
  if (!state.goal) return "Set a learning goal";
  return (
    state.tasks.find((t) => !t.done)?.title ||
    "Create a manageable practice task"
  );
}

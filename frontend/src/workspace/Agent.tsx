import { plan, studyRequest, hasPriorPractice } from "./planner";
import { useState, useEffect, useRef } from "react";
import { Orbit, ArrowUp, SquarePen, History, Trash2, X } from "lucide-react";
import type { Workspace } from "./model";
type Destination = "Profile" | "Path" | "Tasks" | "Learn";
type Turn = {
  id: string;
  prompt: string;
  followUp?: boolean;
  taskId?: string;
  answer?: number;
  reason?: string;
  steps: string[];
  status: "response" | "check" | "proposed" | "saved" | "discarded";
};
type Chat = { id: string; turns: Turn[] };
const key = "evo.demo.chats.v1";
export function clearLocalChats() {
  localStorage.removeItem(key);
}
function load(local: boolean): Chat[] {
  if (!local) return [];
  try {
    const data = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(data)
      ? data.filter(
          (c) =>
            typeof c?.id === "string" &&
            Array.isArray(c.turns) &&
            c.turns.every(
              (t: Turn) =>
                typeof t?.id === "string" &&
                typeof t.prompt === "string" &&
                Array.isArray(t.steps) &&
                t.steps.every((s) => typeof s === "string") &&
                (t.reason === undefined || typeof t.reason === "string") &&
                [
                  "response",
                  "check",
                  "proposed",
                  "saved",
                  "discarded",
                ].includes(t.status),
            ),
        )
      : [];
  } catch {
    return [];
  }
}
export function Agent({
  state,
  busy,
  local,
  onComplete,
  onNavigate,
  onPlan,
}: {
  state: Workspace;
  busy: boolean;
  local: boolean;
  onComplete: (id: string) => Promise<boolean>;
  onNavigate: (p: Destination) => void;
  onPlan: (goal: string, steps: string[]) => Promise<boolean>;
}) {
  const [chats, setChats] = useState(() => load(local)),
    [active, setActive] = useState(() => chats[0]?.id || ""),
    [topic, setTopic] = useState(""),
    [history, setHistory] = useState(false),
    [notice, setNotice] = useState("");
  const chat = chats.find((c) => c.id === active);
  const bottom = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (chat?.turns.length)
      bottom.current?.scrollIntoView({ block: "nearest" });
  }, [active, chat?.turns.length]);
  function save(next: Chat[]) {
    setNotice("");
    setChats(next);
    if (local) {
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        setNotice("Conversation could not be saved to device storage.");
      }
    }
  }
  function update(id: string, status: Turn["status"]) {
    save(
      chats.map((c) => ({
        ...c,
        turns: c.turns.map((t) => (t.id === id ? { ...t, status } : t)),
      })),
    );
  }
  function propose() {
    const prompt = topic.trim();
    if (!prompt || busy) return;
    const followUp = hasPriorPractice(prompt, state.tasks);
    const { steps, reason, options } = plan(prompt, undefined, followUp);
    const reply = studyRequest(prompt, state.tasks);
    const turn: Turn = reply
      ? { id: crypto.randomUUID(), prompt, ...reply, status: "response" }
      : {
          id: crypto.randomUUID(),
          prompt,
          followUp,
          steps,
          reason,
          status: options.length ? "check" : "proposed",
        };
    const id = active || crypto.randomUUID();
    save(
      chat
        ? chats.map((c) =>
            c.id === id ? { ...c, turns: [...c.turns, turn] } : c,
          )
        : [{ id, turns: [turn] }, ...chats],
    );
    setActive(id);
    setTopic("");
  }
  function answerCheck(turn: Turn, answer: number) {
    const { reason, steps } = plan(turn.prompt, answer, turn.followUp);
    save(
      chats.map((c) => ({
        ...c,
        turns: c.turns.map((t) =>
          t.id === turn.id
            ? { ...t, answer, reason, steps, status: "proposed" as const }
            : t,
        ),
      })),
    );
  }
  return (
    <section className={"agent-chat" + (chat ? " agent-has-chat" : "")}>
      <div className="agent-welcome">
        <div className="agent-toolbar">
          <span className="agent-mode">
            EVO <small> / Planner</small>
          </span>
          <div>
            <button
              className="icon"
              title="New conversation"
              aria-label="New conversation"
              disabled={busy}
              onClick={() => {
                setActive("");
                setTopic("");
                setHistory(false);
                setNotice("");
              }}
            >
              <SquarePen size={19} />
            </button>
            <button
              className="icon"
              title="Conversation history"
              aria-label="Conversation history"
              aria-expanded={history}
              onClick={() => setHistory(!history)}
            >
              <History size={19} />
            </button>
          </div>
        </div>
        {history && (
          <section className="agent-history">
            <div className="agent-history-head">
              <strong>Conversations</strong>
              <button
                className="icon"
                aria-label="Close history"
                onClick={() => setHistory(false)}
              >
                <X size={18} />
              </button>
            </div>
            <small>
              {local ? "On this device" : "Temporary while Agent is open"}
            </small>
            {!chats.length && <p>No conversations yet.</p>}
            {chats.map((c) => (
              <div className="agent-history-row" key={c.id}>
                <button
                  className="agent-history-title"
                  disabled={busy}
                  aria-current={active === c.id ? "true" : undefined}
                  onClick={() => {
                    setActive(c.id);
                    setHistory(false);
                  }}
                >
                  {c.turns[0]?.prompt || "New conversation"}
                </button>
                <button
                  className="icon"
                  disabled={busy}
                  aria-label="Delete conversation"
                  onClick={() => {
                    if (
                      window.confirm(
                        "Delete this conversation? Saved workspace tasks will remain.",
                      )
                    ) {
                      save(chats.filter((x) => x.id !== c.id));
                      if (active === c.id) setActive("");
                    }
                  }}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </section>
        )}
        {!chat && (
          <div className="agent-intro">
            <Orbit size={42} strokeWidth={1.2} />
            <h2>
              {state.name
                ? "How can I help, " + state.name + "?"
                : "What are we learning today?"}
            </h2>
          </div>
        )}
        {chat && (
          <div className="agent-thread">
            {chat.turns.map((t) => (
              <article key={t.id} className="agent-turn">
                <div className="agent-user-message">{t.prompt}</div>
                <div className="agent-answer">
                  <Orbit size={22} strokeWidth={1.4} />
                  <div>
                    <strong>EVO</strong>
                    {t.answer !== undefined && (
                      <p>
                        {plan(t.prompt, undefined, t.followUp).reason} Your
                        answer:{" "}
                        {
                          plan(t.prompt, undefined, t.followUp).options[
                            t.answer
                          ]
                        }
                      </p>
                    )}
                    <p>{t.reason || "Your study plan"}</p>
                    <ol>
                      {t.steps.map((s) => (
                        <li key={s}>{t.reason ? s : s.split(" — ")[0]}</li>
                      ))}
                    </ol>
                    <div className="agent-actions">
                      {t.status === "response" ? (
                        <>
                          {t.taskId &&
                            state.tasks.some(
                              (task) => task.id === t.taskId && !task.done,
                            ) && (
                              <button
                                className="primary"
                                disabled={busy}
                                onClick={async () => {
                                  if (t.taskId && (await onComplete(t.taskId)))
                                    setNotice(
                                      "Step complete. Ask for the next task.",
                                    );
                                }}
                              >
                                Mark complete
                              </button>
                            )}
                          {t.taskId &&
                            state.tasks.some(
                              (task) => task.id === t.taskId && task.done,
                            ) && <small>Completed</small>}
                          <button
                            className="secondary"
                            onClick={() => onNavigate("Path")}
                          >
                            View roadmap
                          </button>
                        </>
                      ) : t.status === "check" ? (
                        plan(t.prompt, undefined, t.followUp).options.map(
                          (option, index) => (
                            <button
                              key={option}
                              className="secondary"
                              disabled={busy}
                              onClick={() => answerCheck(t, index)}
                            >
                              {option}
                            </button>
                          ),
                        )
                      ) : t.status === "proposed" ? (
                        <>
                          <button
                            className="primary"
                            disabled={busy}
                            onClick={async () => {
                              if (await onPlan(t.prompt, t.steps)) {
                                update(t.id, "saved");
                              } else
                                setNotice(
                                  "Could not confirm the save. Retry to check for existing steps.",
                                );
                            }}
                          >
                            Save plan
                          </button>
                          <button
                            className="secondary"
                            disabled={busy}
                            onClick={() => update(t.id, "discarded")}
                          >
                            Discard
                          </button>
                        </>
                      ) : (
                        <small>
                          {t.status === "saved"
                            ? "Saved to workspace"
                            : "Discarded"}
                        </small>
                      )}
                      {t.status === "saved" && (
                        <button
                          className="secondary"
                          onClick={() => onNavigate("Path")}
                        >
                          View roadmap
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            ))}
            <div ref={bottom} />
          </div>
        )}
        <div className="agent-input-area">
          <form
            className="agent-composer"
            onSubmit={(e) => {
              e.preventDefault();
              propose();
            }}
          >
            <textarea
              aria-label="Learning goal"
              placeholder="Try “I have 15 minutes for Python”"
              rows={2}
              maxLength={120}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  propose();
                }
              }}
            />
            <div className="composer-footer">
              <small>Learning plan</small>
              <button
                className="primary"
                aria-label="Send learning goal"
                disabled={busy || !topic.trim()}
              >
                <ArrowUp size={20} />
              </button>
            </div>
          </form>
          <p className="agent-disclosure">
            Try Python, SQL, JavaScript or algebra · Ask “next” or “progress”
          </p>
          {notice && <p role="status">{notice}</p>}
        </div>
      </div>
    </section>
  );
}

import type { Entry } from "./course";
import { explain, tutorReady, loadTutor, excerpts } from "./tutor";
import {
  lesson,
  reviewQueue,
  plan,
  studyRequest,
  hasPriorPractice,
} from "./planner";
import {
  useState,
  useEffect,
  useRef,
  useLayoutEffect,
  useImperativeHandle,
  type Ref,
} from "react";
import {
  Orbit,
  ArrowUp,
  BookOpen,
  Copy,
  Check,
  ChevronDown,
  RotateCcw,
  ArrowRight,
  Paperclip,
  Brain,
  Clock3,
  SquarePen,
  History,
  Trash2,
  X,
} from "lucide-react";
import type { Workspace } from "./model";
type Destination = "Profile" | "Path" | "Tasks" | "Learn";
type Turn = {
  id: string;
  prompt: string;
  followUp?: boolean;
  taskId?: string;
  ai?: boolean;
  sourceTitle?: string;
  sourceId?: string;
  lessonVersion?: number;
  answer?: number;
  answeredAt?: number;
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
    return parseChats(data);
  } catch {
    return [];
  }
}
function parseChats(data: unknown): Chat[] {
  return Array.isArray(data)
    ? data
        .filter(
          (c) =>
            typeof c?.id === "string" &&
            Array.isArray(c.turns) &&
            c.turns.every(
              (t: Turn) =>
                typeof t?.id === "string" &&
                typeof t.prompt === "string" &&
                (t.sourceId === undefined || typeof t.sourceId === "string") &&
                (t.sourceTitle === undefined ||
                  typeof t.sourceTitle === "string") &&
                Array.isArray(t.steps) &&
                t.steps.every((s) => typeof s === "string") &&
                (t.answer === undefined || [0, 1, 2].includes(t.answer)) &&
                (t.answeredAt === undefined ||
                  Number.isSafeInteger(t.answeredAt)) &&
                (t.followUp === undefined || typeof t.followUp === "boolean") &&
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
        .map((c: Chat) => ({
          ...c,
          turns: c.turns.map((t) => ({
            ...t,
            lessonVersion: t.lessonVersion === 2 ? 2 : 1,
          })),
        }))
    : [];
}
export type AgentHandle = { start: (goal: string, stage?: boolean) => void };
export type Review = ReturnType<typeof reviewQueue>;
function Example({ text }: { text: string }) {
  return (
    <div className="worked">
      {text.split("\n\n").map((part, i) =>
        part.startsWith("SELECT ") ? (
          <pre key={i}>
            <code>{part}</code>
          </pre>
        ) : (
          <p key={i}>{part}</p>
        ),
      )}
    </div>
  );
}
function CopyAnswer({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <button
      type="button"
      className="copy-answer"
      title="Copy response"
      aria-label="Copy response"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setFailed(false);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          setFailed(true);
        }
      }}
    >
      {copied ? <Check size={15} /> : <Copy size={15} />}
      {copied ? "Copied" : failed ? "Select text to copy" : ""}
    </button>
  );
}
const suggestions = [
  { icon: BookOpen, label: "Explain a concept", prompt: "Explain" },
  { icon: Brain, label: "Quiz me", prompt: "Quiz me on" },
  { icon: Clock3, label: "Quick practice", prompt: "15 minutes of" },
];
export function Agent({
  ref,
  visible,
  onReview,
  historyRequest,
  state,
  busy: workspaceBusy,
  local,
  onComplete,
  onMaterial,
  sources,
  onNavigate,
  onPlan,
}: {
  ref: Ref<AgentHandle>;
  visible: boolean;
  onReview: (queue: Review) => void;
  historyRequest: (method: string, body?: unknown) => Promise<unknown>;
  state: Workspace;
  busy: boolean;
  local: boolean;
  onComplete: (id: string) => Promise<boolean>;
  onMaterial: (id?: string) => void;
  sources: Entry[];
  onNavigate: (p: Destination) => void;
  onPlan: (goal: string, steps: string[]) => Promise<boolean>;
}) {
  const [chats, setChats] = useState(() => load(local)),
    [active, setActive] = useState(() => chats[0]?.id || ""),
    [topic, setTopic] = useState(""),
    [history, setHistory] = useState(false),
    [notice, setNotice] = useState("");
  const [revision, setRevision] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(!local);
  const [syncError, setSyncError] = useState("");
  const [retryMethod, setRetryMethod] = useState("PUT");
  const [loaded, setLoaded] = useState(local);
  const [canAsk, setCanAsk] = useState(false);
  const [setup, showSetup] = useState(false);
  const [progress, setProgress] = useState("");
  const [sourceId, setSource] = useState("");
  const source = sources.find((e) => e.id === sourceId);
  const [ask, setAsk] = useState(false);
  const [thinking, setThinking] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    void tutorReady().then(setCanAsk);
    return () => controller.current?.abort();
  }, []);
  const busy = workspaceBusy || syncing || thinking || !!progress;
  async function download() {
    const abort = new AbortController();
    controller.current = abort;
    setProgress("Checking device…");
    setNotice("");
    showSetup(false);
    try {
      await loadTutor(abort.signal, setProgress);
      if (!abort.signal.aborted) {
        setCanAsk(true);
        setAsk(true);
      }
    } catch {
      setNotice(
        abort.signal.aborted
          ? "Model setup cancelled."
          : "This model could not load. Check WebGPU, available memory and connectivity. You can still search notes or use guided practice.",
      );
    } finally {
      setProgress("");
      controller.current = null;
    }
  }
  async function sync(method: string, data: Chat[] = chats) {
    setSyncing(true);
    try {
      const result = (await historyRequest(
        method,
        method === "GET"
          ? undefined
          : { revision, chats: method === "PUT" ? data : [] },
      )) as { revision: string | null; chats?: unknown };
      if (result.revision !== null && typeof result.revision !== "string")
        throw Error();
      if (method === "GET") {
        const incoming = parseChats(result.chats);
        if (
          !Array.isArray(result.chats) ||
          incoming.length !== result.chats.length
        )
          throw Error();
        setChats(incoming);
        setActive(incoming[0]?.id || "");
      }
      if (method === "DELETE") {
        setChats([]);
        setActive("");
      }
      setRevision(result.revision);
      setLoaded(true);
      setSyncError("");
    } catch {
      setRetryMethod(method);
      setSyncError(
        method === "GET"
          ? "History unavailable. New chats are temporary."
          : "History could not sync. Retry or reload before leaving. Another device may have saved changes.",
      );
    } finally {
      setSyncing(false);
    }
  }
  useEffect(() => {
    if (!local) void sync("GET");
  }, [local]);
  const chat = chats.find((c) => c.id === active);
  const thread = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const last = chat?.turns.at(-1);
  const [catalog, setCatalog] = useState(false);
  const [intent, setIntent] = useState("Explain");
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (catalog) dialog.current?.showModal();
    else dialog.current?.close();
  }, [catalog]);
  useLayoutEffect(() => {
    if (!visible) return;
    const area = field.current;
    if (area) {
      area.style.height = "auto";
      area.style.height = Math.min(144, area.scrollHeight) + "px";
    }
  }, [topic, visible, chat?.id]);
  useLayoutEffect(() => {
    const box = thread.current;
    if (visible && box) box.scrollTop = box.scrollHeight;
  }, [active, visible, last?.id, last?.status, thinking]);
  useEffect(() => {
    const refresh = () => onReview(reviewQueue(chats));
    refresh();
    const timer = setInterval(refresh, 30000);
    return () => clearInterval(timer);
  }, [chats, onReview]);
  useEffect(() => {
    if (!visible) {
      showSetup(false);
      setHistory(false);
      setCatalog(false);
    }
  }, [visible]);
  useImperativeHandle(ref, () => ({
    start(goal, stage) {
      setHistory(false);
      setCatalog(false);
      setAsk(false);
      if (busy) {
        setNotice("Please wait for the current request to finish.");
        return;
      }
      void propose(goal, stage);
    },
  }));
  function checkFor(t: Turn) {
    return plan(t.prompt, undefined, t.followUp, t.lessonVersion === 1);
  }
  function save(next: Chat[]) {
    setNotice("");
    // Restore the last edited conversation first on the next visit.
    const selected = next.find((c) => c.id === active);
    if (
      selected &&
      chats.some(
        (c) => c.id === active && c.turns.length !== selected.turns.length,
      ) &&
      next.length === chats.length
    )
      next = [selected, ...next.filter((c) => c !== selected)];
    setChats(next);
    if (!local && revision) void sync("PUT", next);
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
  async function propose(shortcut?: string, stage?: boolean): Promise<void> {
    let prompt = shortcut ?? topic.trim();
    if (!prompt || busy || ((!ask || shortcut) && prompt.length > 240)) return;
    setCatalog(false);
    setHistory(false);
    if (shortcut) {
      setAsk(false);
      setSource("");
    }
    if ((ask || source) && !shortcut) {
      setThinking(true);
      const abort = new AbortController();
      controller.current = abort;
      const timer = setTimeout(() => abort.abort(), 45000);
      try {
        const reason = ask
          ? await explain(
              prompt,
              chat?.turns ?? [],
              abort.signal,
              state,
              source,
            )
          : (source && excerpts(source, prompt)) ||
            "I couldn’t find those words in your notes. Try a different term or open Materials to check the text.";
        if (abort.signal.aborted) return;
        const turn: Turn = {
          id: crypto.randomUUID(),
          prompt,
          ai: ask,
          ...(source ? { sourceTitle: source.title, sourceId: source.id } : {}),
          reason,
          steps: [],
          status: "response",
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
      } catch {
        setNotice("The on-device tutor stopped. Retry or use the planner.");
      } finally {
        clearTimeout(timer);
        controller.current = null;
        setThinking(false);
      }
      return;
    }
    if (
      !shortcut &&
      /^(?:study (?:my |from )?notes|upload(?: a)? (?:pdf|file)|quiz me (?:on|from) my notes)[.!?]?$/i.test(
        prompt,
      )
    ) {
      setTopic("");
      onMaterial(sources[0]?.id);
      return;
    }
    // Accept short typed answers as well as the visible choice buttons.
    if (!shortcut && last?.status === "check") {
      const value = prompt.toLowerCase().replace(/[.!?]+$/, "");
      const index = checkFor(last).options.findIndex(
        (v, i) => v.toLowerCase() === value || "abc"[i] === value,
      );
      if (index >= 0) {
        answerCheck(last, index);
        setTopic("");
        return;
      }
    }
    const previous = chat?.turns
      .slice()
      .reverse()
      .find((t) => t.status === "check" || t.answer !== undefined);
    if (
      previous &&
      !shortcut &&
      /^(?:another(?: question)?|quiz me again|try again|next question)[.!?]?$/i.test(
        prompt,
      )
    ) {
      setTopic("");
      return void propose(previous.prompt, !previous.followUp);
    }
    if (
      previous &&
      !shortcut &&
      /^(?:why|help|hint|explain(?: it| that| again)?|show (?:an )?example|i (?:don't|don’t) understand)[.!?]?$/i.test(
        prompt,
      )
    ) {
      const info = lesson(
        previous.prompt,
        previous.followUp,
        previous.lessonVersion === 1,
      );
      setNotice(info.example || "Open Topics for a guided example.");
      setTopic("");
      return;
    }
    if (
      !shortcut &&
      /^(?:quiz me|explain a concept|quick practice)[.!?]?$/i.test(prompt)
    ) {
      setIntent(
        /^quiz/i.test(prompt)
          ? "Quiz me on"
          : /^quick/i.test(prompt)
            ? "15 minutes of"
            : "Explain",
      );
      setCatalog(true);
      setTopic("");
      return;
    }
    const reviewing = /^(review|revision|revise|review now)[.!?]?$/i.test(
      prompt,
    );
    const queue = reviewing ? reviewQueue(chats) : null;
    const due = queue?.due[0];
    if (due) prompt = due.prompt;
    const followUp =
      stage ?? due?.followUp ?? hasPriorPractice(prompt, state.tasks);
    const { steps, reason, options } = plan(prompt, undefined, followUp);
    const reply =
      queue && !due
        ? {
            reason: queue.ordered.length
              ? "No reviews due. Your next checks:"
              : "Choose a lesson from Topics and answer a question to schedule your first review.",
            steps: queue.ordered
              .slice(0, 4)
              .map((x) => x.prompt + " · " + new Date(x.due).toLocaleString()),
          }
        : studyRequest(prompt, state.tasks);
    const turn: Turn = reply
      ? { id: crypto.randomUUID(), prompt, ...reply, status: "response" }
      : {
          id: crypto.randomUUID(),
          prompt,
          followUp,
          lessonVersion: 2,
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
    if (!shortcut) setTopic("");
  }
  function answerCheck(turn: Turn, answer: number) {
    const { reason, steps } = plan(
      turn.prompt,
      answer,
      turn.followUp,
      turn.lessonVersion === 1,
    );
    save(
      chats.map((c) => ({
        ...c,
        turns: c.turns.map((t) =>
          t.id === turn.id
            ? {
                ...t,
                answer,
                answeredAt: Date.now(),
                reason,
                steps:
                  state.pace === "Step by step" || state.pace === "Fast review"
                    ? steps.slice(0, 1)
                    : steps,
                status: "proposed" as const,
              }
            : t,
        ),
      })),
    );
  }
  return (
    <section
      aria-label="Study conversation"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setHistory(false);
          setCatalog(false);
        }
      }}
      className={"agent-chat" + (chat ? " agent-has-chat" : "")}
    >
      <div className="agent-welcome">
        <div className="agent-toolbar">
          <span className="agent-mode">
            {ask ? "On-device tutor" : "Study agent"}{" "}
            <small>
              {local
                ? "Local demo"
                : revision
                  ? "Synced"
                  : syncing
                    ? "Loading…"
                    : "Temporary chat"}
            </small>
          </span>
          <div>
            <button
              className="icon"
              title="New conversation"
              aria-label="New conversation"
              disabled={busy}
              onClick={() => {
                setActive("");
                setSource("");
                showSetup(false);
                setCatalog(false);
                setTopic("");
                field.current?.focus();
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
              onClick={() => {
                setCatalog(false);
                setHistory(!history);
              }}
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
              {local
                ? "On this device"
                : revision
                  ? "Synced with your account"
                  : "Temporary while Agent is open"}
            </small>
            {!local && loaded && (
              <button
                className="secondary"
                disabled={busy}
                onClick={() => {
                  if (revision) {
                    if (
                      window.confirm(
                        "Delete synced conversations on all devices and turn off sync? Saved tasks will remain.",
                      )
                    )
                      void sync("DELETE");
                  } else if (
                    window.confirm(
                      "Save existing and future chats to your EVO account across devices?",
                    )
                  )
                    void sync("PUT");
                }}
              >
                {revision
                  ? "Delete chats & stop sync"
                  : "Sync chats across devices"}
              </button>
            )}
            {!chats.length && <p>No conversations yet.</p>}
            {chats.map((c) => (
              <div className="agent-history-row" key={c.id}>
                <button
                  className="agent-history-title"
                  disabled={busy}
                  aria-current={active === c.id ? "true" : undefined}
                  onClick={() => {
                    setActive(c.id);
                    setSource("");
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
            <div className="orbit-emblem" aria-hidden="true">
              <i />
              <i />
              <Orbit size={45} strokeWidth={1.15} />
            </div>
            <h2>
              {state.name
                ? "Ready to study, " + state.name + "?"
                : "What are we learning today?"}
            </h2>
            {state.goal && (
              <button
                className="resume-goal"
                disabled={busy}
                onClick={() =>
                  void propose(
                    state.tasks.some((t) => !t.done) ? "next" : state.goal,
                  )
                }
              >
                <ArrowRight size={16} />{" "}
                {state.tasks.some((t) => !t.done) ? "Continue" : "Revisit"} ·{" "}
                {lesson(state.goal).name || state.goal}
              </button>
            )}
          </div>
        )}
        {chat && (
          <div
            className="agent-thread"
            ref={thread}
            role="log"
            aria-label="Conversation"
            tabIndex={0}
          >
            {chat.turns.map((t) => {
              const info = lesson(t.prompt, t.followUp, t.lessonVersion === 1);
              const check = checkFor(t);
              const answered = t.answer !== undefined;
              const guided =
                !!info.name && !t.ai && (answered || t.status === "check");
              const showExample =
                state.style === "Examples" ||
                state.style === "Concepts first" ||
                /\b(explain|example|teach|how does|what is)\b/i.test(t.prompt);
              return (
                <article key={t.id} className="agent-turn">
                  <div className="agent-user-message">{t.prompt}</div>
                  <div className="agent-answer">
                    <Orbit size={22} strokeWidth={1.4} />
                    <div>
                      <div className="answer-line">
                        <strong>
                          {t.ai
                            ? "EVO · On-device AI"
                            : t.sourceTitle
                              ? "EVO · Notes"
                              : "EVO"}
                        </strong>
                        {guided && (
                          <span>
                            {info.name} ·{" "}
                            {t.followUp ? "Follow-up" : "Quick check"}
                          </span>
                        )}
                        <CopyAnswer
                          value={[
                            guided ? info.example : "",
                            answered ? check.reason : "",
                            t.reason,
                            ...t.steps,
                          ]
                            .filter(Boolean)
                            .join("\n\n")}
                        />
                      </div>
                      {t.sourceTitle && (
                        <small className="source-credit">{t.sourceTitle}</small>
                      )}
                      {guided &&
                        info.example &&
                        (showExample ? (
                          <Example text={info.example} />
                        ) : (
                          <details className="example-fold">
                            <summary>Worked example</summary>
                            <Example text={info.example} />
                          </details>
                        ))}
                      {guided && (
                        <p className="check-question">
                          {check.reason.split(" · ").at(-1)}
                        </p>
                      )}
                      {answered && t.answer !== undefined && (
                        <div className="your-choice">
                          Your answer · {check.options[t.answer]}
                        </div>
                      )}
                      {t.status !== "check" && (
                        <p className={answered ? "feedback" : "response-copy"}>
                          {t.reason || "Your study plan"}
                        </p>
                      )}
                      {t.steps.length > 0 && (
                        <>
                          {t.status !== "response" && (
                            <div className="practice-label">
                              Try it yourself
                            </div>
                          )}
                          <ol>
                            {t.steps.map((s, i) => (
                              <li key={i}>
                                {t.reason ? s : s.split(" — ")[0]}
                              </li>
                            ))}
                          </ol>
                        </>
                      )}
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
                                    if (
                                      t.taskId &&
                                      (await onComplete(t.taskId))
                                    )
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
                            {t.sourceTitle ? (
                              <button
                                className="secondary"
                                onClick={() => onMaterial(t.sourceId)}
                              >
                                Open study material
                              </button>
                            ) : (
                              !t.ai && (
                                <button
                                  className="secondary"
                                  onClick={() => onNavigate("Path")}
                                >
                                  View roadmap
                                </button>
                              )
                            )}
                          </>
                        ) : t.status === "check" ? (
                          check.options.map((option, index) => (
                            <button
                              key={option}
                              aria-label={option}
                              className="secondary option-button"
                              disabled={busy}
                              onClick={() => answerCheck(t, index)}
                            >
                              <span aria-hidden="true">{"ABC"[index]}</span>
                              {option}
                            </button>
                          ))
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
                        {guided && answered && last?.id === t.id && (
                          <button
                            className="secondary"
                            disabled={busy}
                            onClick={() => void propose(t.prompt, !t.followUp)}
                          >
                            <RotateCcw size={15} />
                            Another question
                          </button>
                        )}
                        {!guided && t.status === "proposed" && (
                          <button
                            className="secondary"
                            onClick={() => {
                              if (!topic) setTopic(t.prompt);
                              if (canAsk) setAsk(true);
                              else showSetup(true);
                            }}
                          >
                            Ask AI tutor
                          </button>
                        )}
                        {!guided && t.status === "proposed" && (
                          <button
                            className="secondary"
                            onClick={() => onMaterial()}
                          >
                            Study from notes
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
        <div className="agent-input-area">
          <dialog
            ref={dialog}
            className="lesson-menu"
            aria-label="Guided practice"
            onCancel={() => setCatalog(false)}
            onClick={(e) => {
              if (e.target === dialog.current) setCatalog(false);
            }}
          >
            <div>
              <div className="agent-history-head">
                <strong>
                  {intent === "15 minutes of"
                    ? "Quick practice"
                    : intent === "Explain"
                      ? "Explain a concept"
                      : "Quiz me"}
                </strong>
                <button
                  className="icon"
                  aria-label="Close topics"
                  onClick={() => setCatalog(false)}
                >
                  <X size={16} />
                </button>
              </div>
              <p>Choose a lesson or type another subject for a study plan.</p>
              <div className="lesson-list">
                {[
                  "Python functions",
                  "Python loops",
                  "SQL COUNT",
                  "SQL LEFT JOIN",
                  "JavaScript arrays",
                  "Algebra",
                  "Photosynthesis",
                  "Average speed",
                ].map((title) => (
                  <button
                    key={title}
                    disabled={busy}
                    onClick={() => void propose(intent + " " + title)}
                  >
                    {title}
                    <ArrowRight size={14} />
                  </button>
                ))}
              </div>
            </div>
          </dialog>
          {notice && (
            <div className="agent-status" role="status">
              <span>{notice}</span>
              <button
                className="icon"
                aria-label="Dismiss message"
                onClick={() => setNotice("")}
              >
                <X size={15} />
              </button>
            </div>
          )}
          {thinking && <p role="status">Working on your question…</p>}
          {progress && (
            <div className="agent-status" role="status">
              {progress}
              <button type="button" onClick={() => controller.current?.abort()}>
                Cancel
              </button>
            </div>
          )}
          {setup && (
            <div className="tutor-setup">
              <strong>On-device AI tutor</strong>
              <button
                type="button"
                className="icon"
                aria-label="Close tutor setup"
                onClick={() => showSetup(false)}
              >
                <X size={15} />
              </button>
              {"gpu" in navigator ? (
                <>
                  <p>
                    Download Qwen 2.5 1.5B from Hugging Face and WebLLM model
                    files. Allow about 2 GB of storage and use Wi-Fi. Requires
                    WebGPU. Generated answers can be wrong.
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    className="secondary"
                    onClick={download}
                  >
                    Download model
                  </button>
                </>
              ) : (
                <p>
                  This device has no available AI model or WebGPU. Search your
                  notes or try guided practice.
                </p>
              )}
            </div>
          )}
          <form
            className="agent-composer"
            onSubmit={(e) => {
              e.preventDefault();
              propose();
            }}
          >
            {sources.length > 0 && (
              <div className="source-picker">
                <select
                  disabled={busy}
                  aria-label="Use saved notes"
                  value={source?.id || ""}
                  onChange={(e) => setSource(e.target.value)}
                >
                  <option value="">
                    No source · {ask ? "General tutoring" : "Guided practice"}
                  </option>
                  {sources.map((n) => (
                    <option value={n.id} key={n.id}>
                      {n.title}
                    </option>
                  ))}
                </select>
                {source && (
                  <small>
                    {ask ? "Tutor with notes" : "Extract matches"} ·{" "}
                    {revision
                      ? "Responses sync with chats"
                      : local
                        ? "Saved in demo chat"
                        : "Temporary chat"}
                  </small>
                )}
              </div>
            )}
            <textarea
              ref={field}
              aria-label="Learning goal"
              readOnly={thinking}
              placeholder={
                ask
                  ? "Ask a study question"
                  : source
                    ? "Search your material…"
                    : last?.status === "check"
                      ? "Type an answer or ask for a hint…"
                      : chat
                        ? "Ask for practice, a plan or your next step…"
                        : "What would you like to study?"
              }
              rows={2}
              maxLength={ask ? 2000 : 240}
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
              {thinking ? (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => controller.current?.abort()}
                >
                  Stop
                </button>
              ) : (
                <div className="composer-tools">
                  <button
                    type="button"
                    title="Study my material"
                    aria-label="Study my material"
                    disabled={busy}
                    onClick={() => onMaterial(source?.id)}
                  >
                    <Paperclip size={16} />
                  </button>
                  {!ask && (
                    <button
                      type="button"
                      aria-expanded={catalog}
                      onClick={() => {
                        setHistory(false);
                        setIntent("Explain");
                        setCatalog(!catalog);
                      }}
                    >
                      <BookOpen size={16} />
                      Topics <ChevronDown size={13} />
                    </button>
                  )}
                  {!canAsk && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => showSetup(!setup)}
                    >
                      AI tutor
                    </button>
                  )}
                  {canAsk && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setAsk(!ask);
                        setCatalog(false);
                        setNotice("");
                      }}
                    >
                      {ask ? "Use planner" : "Ask on device"}
                    </button>
                  )}
                  {!canAsk && !!chat && !source && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void propose("review")}
                    >
                      <RotateCcw size={15} />
                      Review
                    </button>
                  )}
                  {topic.length > 200 && (
                    <small>
                      {topic.length}/{ask ? 2000 : 240}
                    </small>
                  )}
                </div>
              )}
              <button
                className="primary"
                aria-label="Send learning goal"
                disabled={busy || !topic.trim() || (!ask && topic.length > 240)}
              >
                <ArrowUp size={20} />
              </button>
            </div>
          </form>
          {!chat && !ask && !source && (
            <div className="start-prompts">
              {suggestions.map(({ icon: Icon, prompt, label }) => (
                <button
                  key={label}
                  disabled={busy}
                  onClick={() => {
                    setIntent(prompt);
                    setCatalog(true);
                  }}
                >
                  <Icon size={17} />
                  {label}
                </button>
              ))}
            </div>
          )}
          <p className="agent-disclosure">
            {ask
              ? "On-device answers can be wrong. Check important facts."
              : source
                ? "Search matches your words against the saved text."
                : chat
                  ? "Guided practice · Type “next” or “progress” for your tasks."
                  : "Guided lessons and study plans · Browse Topics to get started."}
          </p>
          {syncError && (
            <div role="alert">
              {syncError}
              {loaded && retryMethod !== "GET" && (
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() => void sync(retryMethod)}
                >
                  Retry
                </button>
              )}
              <button
                className="secondary"
                disabled={busy}
                onClick={() => {
                  if (
                    !chats.length ||
                    window.confirm(
                      "Replace this tab’s chats with the latest cloud copy?",
                    )
                  )
                    void sync("GET");
                }}
              >
                Reload history
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

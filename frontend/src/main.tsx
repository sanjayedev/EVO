import { AppBoundary } from "./workspace/AppBoundary";
import { Backup } from "./workspace/Backup";
import { Recovery, recoveryLink } from "./workspace/Recovery";
import { useState, useRef, useLayoutEffect, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutGrid,
  Sparkles,
  BookOpen,
  Route,
  ListTodo,
  Brain,
  UserRound,
  ArrowUpRight,
  Plus,
  Trash2,
  CircleCheck,
  Orbit,
  ArrowRight,
} from "lucide-react";
import "./styles.css";
import { AndroidUpdate } from "./workspace/AndroidUpdate";
import {
  Agent,
  clearLocalChats,
  type AgentHandle,
  type Review,
} from "./workspace/Agent";
import { ProfileForm } from "./workspace/ProfileForm";
import { practiceForTask } from "./workspace/planner";
import { StudyDesk, Syllabus } from "./workspace/StudyDesk";
import { useLibrary, clearLibrary } from "./workspace/useLibrary";
import { LearningLibrary } from "./workspace/LearningLibrary";
import { Study } from "./workspace/Study";
import { Access, Onboarding } from "./workspace/Access";
import { useWorkspace, initial } from "./workspace/useWorkspace";
const nav = [
  { name: "Overview", icon: LayoutGrid },
  { name: "Learn", icon: BookOpen },
  { name: "Path", icon: Route },
  { name: "Tasks", icon: ListTodo },
  { name: "Memory", icon: Brain },
  { name: "Profile", icon: UserRound },
] as const;
type Page = (typeof nav)[number]["name"] | "Agent";
const primaryNav = [
  { name: "Overview", icon: LayoutGrid },
  { name: "Agent", icon: Sparkles },
  { name: "Profile", icon: UserRound },
] as const;
function App() {
  const {
    historyRequest,
    libraryRequest,
    state,
    setState,
    savePlan,
    error,
    clearError,
    busy,
    connected,
    authReady,
    login,
    signup,
    logout,
    refresh,
    onboarded,
    finishOnboarding,
  } = useWorkspace();
  const [page, setPage] = useState<Page>("Agent");
  const agent = useRef<AgentHandle>(null);
  const [review, setReview] = useState<Review>({ ordered: [], due: [] });
  const [generation, reset] = useState(0);
  const [studyTab, setStudyTab] = useState("Library");
  const [selected, select] = useState("");
  const library = useLibrary(connected, libraryRequest, generation, authReady);
  function material(id: string) {
    select(id);
    setStudyTab("Materials");
    setPage("Learn");
  }
  const sessionKey = String(connected) + generation;
  const [draft, setDraft] = useState("");

  const dueSources = library.entries.filter(
    (e) =>
      e.kind === "note" &&
      Object.values(e.results ?? {}).some((r) => r.due <= Date.now()),
  );
  const dueCount = review.due.length + dueSources.length;
  const completed = state.tasks.filter((t) => t.done).length;
  const next = state.tasks.find((t) => !t.done);
  const practice = next && practiceForTask(next.title);
  function study(goal: string, stage?: boolean) {
    setPage("Agent");
    agent.current?.start(goal, stage);
  }
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);
  function resetSession() {
    reset((n) => n + 1);
    setStudyTab("Library");
    select("");
    setDraft("");
    setFilter("all");
    setReview({ ordered: [], due: [] });
  }
  async function add(e: FormEvent) {
    e.preventDefault();
    const title = draft.trim();
    if (!title) return;
    const saved = await setState((s) => ({
      ...s,
      tasks: [...s.tasks, { id: crypto.randomUUID(), title, done: false }],
    }));
    if (saved) {
      setDraft("");
      setFilter("pending");
    }
  }

  const [filter, setFilter] = useState<"all" | "pending" | "done">("all");
  const visibleTasks = state.tasks.filter(
    (t) => filter === "all" || (filter === "done" ? t.done : !t.done),
  );
  const taskList = (
    <>
      <form className="inputrow" onSubmit={add}>
        <input
          aria-label="New task"
          placeholder="Add a learning task"
          maxLength={180}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button
          className="primary"
          type="submit"
          disabled={busy || !draft.trim()}
        >
          <Plus size={17} /> Add
        </button>
      </form>
      <div className="filterbar" aria-label="Filter tasks">
        {(["all", "pending", "done"] as const).map((f) => (
          <button
            key={f}
            className="secondary"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
          >
            {f === "all" ? "All" : f === "pending" ? "Pending" : "Completed"}
          </button>
        ))}
      </div>
      {visibleTasks.length === 0 ? (
        <p className="empty">No tasks in this view.</p>
      ) : (
        <ul className="tasks">
          {visibleTasks.map((t) => (
            <li key={t.id}>
              <label>
                <input
                  type="checkbox"
                  checked={t.done}
                  disabled={busy}
                  onChange={() =>
                    setState((s) => ({
                      ...s,
                      tasks: s.tasks.map((x) =>
                        x.id === t.id ? { ...x, done: !x.done } : x,
                      ),
                    }))
                  }
                />
                <span className={t.done ? "finished" : ""}>{t.title}</span>
              </label>
              {!t.done && practiceForTask(t.title) && (
                <button
                  className="icon"
                  aria-label={"Practice " + t.title}
                  title="Practice in Agent"
                  onClick={() => study(practiceForTask(t.title)!)}
                >
                  <BookOpen size={16} />
                </button>
              )}
              <button
                className="icon"
                aria-label={"Delete " + t.title}
                disabled={busy}
                onClick={() => {
                  if (window.confirm("Delete this learning task?"))
                    void setState((s) => ({
                      ...s,
                      tasks: s.tasks.filter((x) => x.id !== t.id),
                    }));
                }}
              >
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
  const [guest, setGuestState] = useState(() => {
    try {
      return sessionStorage.getItem("evo.demo") === "1";
    } catch {
      return false;
    }
  });
  function setGuest(value: boolean) {
    setGuestState(value);
    try {
      if (value) sessionStorage.setItem("evo.demo", "1");
      else sessionStorage.removeItem("evo.demo");
    } catch {
      /* storage unavailable */
    }
  }
  if (!authReady)
    return (
      <main className="access-screen" role="status" aria-live="polite">
        Restoring your session…
      </main>
    );
  if (!connected && !guest)
    return (
      <Access
        clearError={clearError}
        busy={busy}
        error={error}
        login={login}
        createAccount={signup}
        onGuest={() => {
          clearError();
          setGuest(true);
        }}
      />
    );
  if (connected && !onboarded && !state.level && !state.goal)
    return (
      <Onboarding
        busy={busy}
        error={error}
        onFinish={async (level, goal) => {
          if (await setState((s) => ({ ...s, level, goal })))
            finishOnboarding();
        }}
        onSkip={() => finishOnboarding()}
      />
    );
  return (
    <div
      className={`shell ${page === "Agent" ? "agent-shell" : "content-shell"}`}
    >
      <a className="skip" href="#main">
        Skip to content
      </a>
      <aside className="rail">
        <nav aria-label="Workspace">
          {primaryNav.map(({ name, icon: Icon }) => (
            <button
              key={name}
              title={name === "Overview" ? "Workspace" : name}
              aria-label={name === "Overview" ? "Workspace" : name}
              aria-current={
                page === name ||
                (name === "Overview" &&
                  ["Learn", "Path", "Tasks"].includes(page)) ||
                (name === "Profile" && page === "Memory")
                  ? "page"
                  : undefined
              }
              className={
                page === name ||
                (name === "Overview" &&
                  ["Learn", "Path", "Tasks"].includes(page)) ||
                (name === "Profile" && page === "Memory")
                  ? "selected"
                  : ""
              }
              onClick={() => setPage(name)}
            >
              <Icon size={19} />
              <span>{name === "Overview" ? "Workspace" : name}</span>
            </button>
          ))}
        </nav>
        <div className="railfoot">
          <span className="statusdot" />{" "}
          {connected ? "Cloud workspace" : "Local workspace"}
        </div>
      </aside>
      <div className="body">
        <header>
          <span className="topbrand">
            <Orbit size={27} /> EVO <span className="muted">/ OS</span>
            <small>LEARNING WORKSPACE</small>
          </span>
          <button
            className="avatar"
            aria-label="Open profile"
            onClick={() => setPage("Profile")}
          >
            <UserRound size={19} />
          </button>
        </header>
        <main id="main" aria-busy={busy}>
          {page !== "Agent" && (
            <>
              <div className="workspace-meta">
                <div className="eyebrow">
                  EVO /{" "}
                  {page === "Overview"
                    ? "WORKSPACE"
                    : page === "Learn"
                      ? "STUDY"
                      : page === "Path"
                        ? "ROADMAP"
                        : page.toUpperCase()}
                </div>
                <span className="mode-label">
                  {connected ? "Cloud workspace" : "Local workspace"}
                </span>
              </div>
              <h1>
                {page === "Learn"
                  ? "Study"
                  : page === "Path"
                    ? "Roadmap"
                    : page === "Overview"
                      ? state.name
                        ? "Welcome, " + state.name
                        : "Your learning workspace"
                      : page}
              </h1>
              <p className="subtitle">
                {page === "Overview"
                  ? ""
                  : page === "Profile"
                    ? "Your learning context and account."
                    : ""}
              </p>
            </>
          )}
          <div hidden={page !== "Agent"} className="chat-host">
            <Agent
              onMaterial={(id) => material(id || "")}
              sources={library.entries.filter(
                (e) => e.kind === "note" && e.body,
              )}
              ref={agent}
              visible={page === "Agent"}
              onReview={setReview}
              historyRequest={historyRequest}
              key={String(connected) + generation}
              local={!connected}
              state={state}
              busy={busy}
              onNavigate={setPage}
              onPlan={savePlan}
              onComplete={(id) =>
                setState((s) => ({
                  ...s,
                  tasks: s.tasks.map((t) =>
                    t.id === id ? { ...t, done: true } : t,
                  ),
                }))
              }
            />
          </div>
          {page === "Overview" && (
            <>
              <section className="hero next-focus">
                <div className="heroart" aria-hidden="true">
                  <Orbit size={180} strokeWidth={0.55} />
                </div>
                <div className="eyebrow">
                  {next ? "UP NEXT" : completed ? "CAUGHT UP" : "START HERE"}
                </div>
                <h2>
                  {next?.title ||
                    (completed
                      ? "All saved steps complete"
                      : state.goal || "Choose your first study session")}
                </h2>
                <div className="focus-actions">
                  {next ? (
                    <>
                      <button
                        className="primary"
                        onClick={() => study(practice || "next")}
                      >
                        {practice ? "Practice with EVO" : "Open in Agent"}
                        <ArrowUpRight size={16} />
                      </button>
                      <button
                        className="secondary"
                        disabled={busy}
                        onClick={() =>
                          void setState((s) => ({
                            ...s,
                            tasks: s.tasks.map((t) =>
                              t.id === next.id ? { ...t, done: true } : t,
                            ),
                          }))
                        }
                      >
                        Mark complete <CircleCheck size={16} />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        className="primary"
                        onClick={() =>
                          state.goal ? study(state.goal) : setPage("Agent")
                        }
                      >
                        {state.goal ? "Revisit goal" : "Plan with EVO"}
                        <ArrowUpRight size={16} />
                      </button>
                      <button
                        className="secondary"
                        onClick={() => {
                          setStudyTab("Library");
                          select("");
                          setPage("Learn");
                        }}
                      >
                        Study from notes
                      </button>
                    </>
                  )}
                </div>
                {state.tasks.length > 0 && (
                  <div className="task-progress">
                    <progress
                      aria-label="Task completion"
                      value={completed}
                      max={state.tasks.length}
                    />
                    <small>
                      {completed} of {state.tasks.length} tasks done
                    </small>
                  </div>
                )}
              </section>
              <div className="hubgrid">
                {(
                  [
                    {
                      label: "Study",
                      value: "Notes & deadlines",
                      page: "Learn",
                      icon: BookOpen,
                    },
                    {
                      label: "Roadmap",
                      value: state.goal ? "View goal" : "Plan a goal",
                      page: "Path",
                      icon: Route,
                    },
                    {
                      label: "Tasks",
                      value: state.tasks.length - completed + " pending",
                      page: "Tasks",
                      icon: ListTodo,
                    },
                    {
                      label: "Review",
                      value: dueCount
                        ? dueCount + " due now"
                        : review.ordered.length +
                          library.entries.filter(
                            (e) => e.kind === "note" && e.results,
                          ).length +
                          " scheduled",
                      page: "Agent",
                      icon: Brain,
                    },
                  ] as const
                ).map(({ label, value, page: target, icon: Icon }) => (
                  <button
                    className="hubtile"
                    key={label}
                    onClick={() =>
                      target === "Agent"
                        ? dueSources[0]
                          ? material(dueSources[0].id)
                          : study("review")
                        : setPage(target)
                    }
                  >
                    <Icon size={19} />
                    <span>{label}</span>
                    <strong>{value}</strong>
                    <ArrowUpRight className="hubarrow" size={14} />
                  </button>
                ))}
              </div>
              <div className="cards">
                <section className="panel review-panel">
                  <div className="eyebrow">PRACTICE</div>
                  <h2>Review schedule</h2>
                  {library.entries
                    .filter((e) => e.kind === "note" && e.results)
                    .map((e) => {
                      const items = Object.values(e.results ?? {});
                      const missed = items.filter((r) => !r.streak).length;
                      const due = items.some((r) => r.due <= Date.now());
                      return (
                        <button
                          key={e.id}
                          className="review-row"
                          onClick={() => material(e.id)}
                        >
                          <span>
                            {e.title}
                            <small>
                              {missed
                                ? missed + " to revisit"
                                : items.length + " answered"}
                            </small>
                          </span>
                          <span>{due ? "Due now" : "Practise"}</span>
                          <ArrowUpRight size={15} />
                        </button>
                      );
                    })}
                  {review.ordered.length === 0 &&
                  !library.entries.some((e) => e.results) ? (
                    <p>Answer a question in Agent to schedule a review.</p>
                  ) : (
                    review.ordered.map((item) => (
                      <button
                        key={item.prompt}
                        className="review-row"
                        onClick={() => study(item.prompt, item.followUp)}
                      >
                        <span>
                          {item.prompt}
                          <small>
                            {item.correct
                              ? "Correct last time"
                              : "Needs practice"}
                          </small>
                        </span>
                        <span>
                          {item.due <= Date.now()
                            ? "Due now"
                            : new Date(item.due).toLocaleString(undefined, {
                                month: "short",
                                day: "numeric",
                                hour: "numeric",
                                minute: "2-digit",
                              })}
                        </span>
                        <ArrowUpRight size={15} />
                      </button>
                    ))
                  )}
                  <small>
                    Based on your chat history and study material. Task
                    checkmarks track completion only.
                  </small>
                </section>
                <LearningLibrary
                  compact
                  library={library}
                  onStudy={material}
                  onOpen={() => {
                    setStudyTab("Library");
                    setPage("Learn");
                  }}
                />
              </div>
              <div className="hubdetails">
                <section className="panel">
                  <div className="eyebrow">RECENT UPDATES</div>
                  <h2>Workspace activity</h2>
                  {(state.updates || []).length ? (
                    <ul className="hubfeed">
                      {(state.updates || []).slice(0, 5).map((u, i) => (
                        <li key={i}>
                          <CircleCheck size={16} />
                          <span>{u.text}</span>
                          <small>{new Date(u.at).toLocaleDateString()}</small>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>
                      No updates yet. Changes to your workspace will appear
                      here.
                    </p>
                  )}
                </section>
              </div>
            </>
          )}
          {page === "Tasks" && (
            <section className="panel">
              <h2>Action queue</h2>
              {taskList}
            </section>
          )}
          {page === "Path" && (
            <section className="panel">
              <h2>Learning direction</h2>
              <p>{state.goal || "No goal set yet."}</p>
              <div className="focus-actions">
                <button
                  className="primary"
                  onClick={() =>
                    state.goal ? study(state.goal) : setPage("Agent")
                  }
                >
                  {state.goal ? "Practice this goal" : "Plan with EVO"}{" "}
                  <ArrowUpRight size={16} />
                </button>
                {next && (
                  <button className="secondary" onClick={() => study("next")}>
                    Start next step <ArrowRight size={16} />
                  </button>
                )}
              </div>
              <p>
                All saved steps across your goals, in the order you added them.
              </p>
              {state.tasks.length > 0 && (
                <ol>
                  {state.tasks.map((t) => (
                    <li key={t.id}>
                      <span className={t.done ? "finished" : ""}>
                        {t.title}
                      </span>{" "}
                      — {t.done ? "Completed" : "Pending"}
                    </li>
                  ))}
                </ol>
              )}
              <button className="secondary" onClick={() => setPage("Tasks")}>
                Manage steps <ArrowRight size={16} />
              </button>
            </section>
          )}
          {page === "Learn" && (
            <div className="filterbar study-tabs">
              {["Library", "Materials", "Syllabus", "Recall practice"].map(
                (t) => (
                  <button
                    key={t}
                    className="secondary"
                    aria-pressed={studyTab === t}
                    onClick={() => setStudyTab(t)}
                  >
                    {t}
                  </button>
                ),
              )}
              {connected && (
                <button
                  className="secondary"
                  disabled={library.saving}
                  onClick={() => void library.reload()}
                >
                  Refresh library
                </button>
              )}
            </div>
          )}
          {(page === "Learn" || page === "Overview") && library.error && (
            <div className="notice" role="alert">
              {library.error}{" "}
              <button
                className="secondary"
                onClick={() => void library.reload()}
              >
                Reload library
              </button>
            </div>
          )}
          <div hidden={page !== "Learn" || studyTab !== "Library"}>
            <LearningLibrary
              key={sessionKey}
              library={library}
              onStudy={material}
            />
          </div>
          <div hidden={page !== "Learn" || studyTab !== "Materials"}>
            <StudyDesk
              key={sessionKey}
              library={library}
              selected={selected}
              select={select}
            />
          </div>
          <div hidden={page !== "Learn" || studyTab !== "Syllabus"}>
            <Syllabus key={sessionKey} library={library} />
          </div>
          <div hidden={page !== "Learn" || studyTab !== "Recall practice"}>
            <Study
              key={String(connected) + generation}
              state={state}
              busy={busy}
              onTask={(title) =>
                setState((s) => ({
                  ...s,
                  tasks: [
                    ...s.tasks,
                    { id: crypto.randomUUID(), title, done: false },
                  ],
                }))
              }
            />
          </div>
          {page === "Profile" && (
            <div className="profile-layout">
              <ProfileForm
                key={`${connected}:${state.name}:${state.level}:${state.subjects}:${state.language}:${state.pace}:${state.style}`}
                state={state}
                busy={busy}
                save={(profile) => setState((s) => ({ ...s, ...profile }))}
              />
              <section className="panel profile">
                <h2>Memory & privacy</h2>
                <p>
                  Review or clear your saved learning context.{" "}
                  {connected
                    ? "Manage chat sync in Agent history."
                    : "Export or restore a backup."}
                </p>
                <button className="secondary" onClick={() => setPage("Memory")}>
                  Memory & backups <ArrowRight size={16} />
                </button>
              </section>
              <section className="panel profile">
                <h2>Account</h2>
                <p>{connected ? "Cloud workspace" : "Guest workspace"}</p>
                {connected ? (
                  <>
                    <button
                      className="secondary"
                      disabled={busy}
                      onClick={() => void refresh()}
                    >
                      Refresh workspace
                    </button>
                    <button
                      className="secondary"
                      disabled={busy}
                      onClick={async () => {
                        await logout();
                        resetSession();
                        setGuest(false);
                        setPage("Agent");
                      }}
                    >
                      Sign out
                    </button>
                  </>
                ) : (
                  <button
                    className="secondary"
                    onClick={() => {
                      resetSession();
                      setGuest(false);
                      setPage("Agent");
                    }}
                  >
                    Sign in
                  </button>
                )}
              </section>
            </div>
          )}
          {page === "Memory" && (
            <section className="panel">
              <h2>Workspace context</h2>
              <p>
                {connected
                  ? "Your profile, goal, tasks, study texts and practice results are stored in your account."
                  : "Your profile, goal and tasks are stored on this device."}{" "}
                Type review in Agent to revisit answers.{" "}
                {connected
                  ? "Enable sync in Agent history to keep answers across devices."
                  : "Your library and conversations stay in this browser."}
              </p>
              <Backup
                state={state}
                local={!connected}
                busy={busy}
                save={(data) => setState(data)}
              />
              <button
                className="secondary"
                disabled={busy || library.saving}
                onClick={async () => {
                  if (
                    window.confirm(
                      connected
                        ? "Clear your cloud profile, goal, tasks, library, quiz results and synced conversations?"
                        : "Clear the local profile, goal, tasks, conversation history, notes and scheduled dates?",
                    )
                  ) {
                    if (await setState(initial)) {
                      resetSession();
                      if (!connected) {
                        try {
                          clearLocalChats();
                          clearLibrary();
                        } catch {
                          window.alert(
                            "Browser storage blocked clearing some local data.",
                          );
                        }
                      }
                    }
                  }
                }}
              >
                Clear current workspace
              </button>
            </section>
          )}
          {error && (
            <p className="notice" role="alert">
              {error}
            </p>
          )}
          {busy && <p role="status">Saving or loading workspace…</p>}
        </main>
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <AppBoundary>
    {recoveryLink ? (
      <Recovery />
    ) : (
      <>
        <App />
        <AndroidUpdate />
      </>
    )}
  </AppBoundary>,
);

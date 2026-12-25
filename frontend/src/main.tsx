import {AppBoundary} from "./workspace/AppBoundary";
import {Backup} from "./workspace/Backup";
import {Recovery,recoveryLink} from "./workspace/Recovery";
import { useState, type FormEvent } from "react";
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
import { Agent, clearLocalChats } from "./workspace/Agent";
import { ProfileForm } from "./workspace/ProfileForm";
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
const primaryNav = [{name:"Overview",icon:LayoutGrid},{name:"Agent",icon:Sparkles},{name:"Profile",icon:UserRound}] as const;
function App() {
  const { historyRequest, state, setState, savePlan, error, clearError, busy, connected, authReady, login, signup, logout, refresh, onboarded, finishOnboarding } = useWorkspace();
  const [page, setPage] = useState<Page>("Agent");
  const [draft, setDraft] = useState("");

  const completed = state.tasks.filter((t) => t.done).length;
  const next = state.tasks.find((t) => !t.done);
  async function add(e: FormEvent) {
    e.preventDefault();
    const title = draft.trim();
    if (!title) return;
    const saved = await setState((s) => ({
      ...s,
      tasks: [...s.tasks, { id: crypto.randomUUID(), title, done: false }],
    }));
    if (saved) setDraft("");
  }

  const [filter, setFilter] = useState<"all"|"pending"|"done">("all");
  const visibleTasks = state.tasks.filter(t=>filter==="all" || (filter==="done" ? t.done : !t.done));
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
        <button className="primary" type="submit" disabled={busy || !draft.trim()}>
          <Plus size={17} /> Add
        </button>
      </form>
      <div className="filterbar" aria-label="Filter tasks">{(["all","pending","done"] as const).map(f=><button key={f} className="secondary" aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f==="all"?"All":f==="pending"?"Pending":"Completed"}</button>)}</div>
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
              <button
                className="icon"
                aria-label={"Delete " + t.title}
                disabled={busy}
                onClick={() => {if(window.confirm("Delete this learning task?")) void setState(s=>({...s,tasks:s.tasks.filter(x=>x.id!==t.id)}));}}
              >
                <Trash2 size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
  const [guest,setGuestState]=useState(()=>{try{return sessionStorage.getItem("evo.demo")==="1"}catch{return false}});
  function setGuest(value:boolean){setGuestState(value);try{if(value)sessionStorage.setItem("evo.demo","1");else sessionStorage.removeItem("evo.demo")}catch{/* storage unavailable */}}
  if(!authReady)return <main className="access-screen" role="status" aria-live="polite">Restoring your session…</main>;
  if(!connected&&!guest)return <Access clearError={clearError} busy={busy} error={error} login={login} createAccount={signup} onGuest={()=>{clearError();setGuest(true)}}/>;
  if(connected&&!onboarded&&!state.level&&!state.goal)return <Onboarding busy={busy} error={error} onFinish={async(level,goal)=>{if(await setState(s=>({...s,level,goal})))finishOnboarding()}} onSkip={()=>finishOnboarding()}/>;
  return (
    <div className={`shell ${page==="Agent"?"agent-shell":"content-shell"}`}>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <aside className="rail">
        <nav aria-label="Workspace">
          {primaryNav.map(({ name, icon: Icon }) => (
            <button
              key={name}
              title={name==="Overview"?"Workspace":name}
              aria-label={name==="Overview"?"Workspace":name}
              aria-current={(page === name || (name==="Overview" && ["Learn","Path","Tasks"].includes(page)) || (name==="Profile" && page==="Memory")) ? "page" : undefined}
              className={(page === name || (name==="Overview" && ["Learn","Path","Tasks"].includes(page)) || (name==="Profile" && page==="Memory")) ? "selected" : ""}
              onClick={() => setPage(name)}
            >
              <Icon size={19} />
              <span>{name==="Overview"?"Workspace":name}</span>
            </button>
          ))}
        </nav>
        <div className="railfoot">
          <span className="statusdot" /> {connected ? "Cloud workspace" : "Local workspace"}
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
          {page !== "Agent" && <><div className="workspace-meta"><div className="eyebrow">EVO / {page==="Overview"?"WORKSPACE":page.toUpperCase()}</div><span className="mode-label">{connected?"Cloud workspace":"Local workspace"}</span></div>
          <h1>
            {page === "Overview"
              ? state.name
                ? "Welcome, " + state.name
                : "Your learning workspace"
              : page}
          </h1>
          <p className="subtitle">
            {page === "Overview"
              ? "A clearer direction for every step forward."
              : page==="Profile"?"Your learning context and account.":""}
          </p>
          </>}
          {page === "Agent" && <Agent historyRequest={historyRequest} key={connected?"cloud":"demo"} local={!connected} state={state} busy={busy} onNavigate={setPage} onPlan={savePlan} onComplete={id=>setState(s=>({...s,tasks:s.tasks.map(t=>t.id===id?{...t,done:true}:t)}))}/>}
          {page === "Overview" && (
            <>
              <div className="hubgrid">
                {(
                  [
                    {
                      label: "Learning",
                      value: state.goal || "Start with EVO",
                      page: "Agent",
                      icon: BookOpen,
                    },
                    {
                      label: "Roadmap",
                      value: state.goal ? "Goal set" : "Plan with EVO",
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
                      label: "Learning context",
                      value: state.subjects ? "Review subjects" : "Not yet provided",
                      page: "Profile",
                      icon: UserRound,
                    },
                  ] as const
                ).map(({ label, value, page: target, icon: Icon }) => (
                  <button
                    className="hubtile"
                    key={label}
                    onClick={() => setPage(target)}
                  >
                    <Icon size={19} />
                    <span>{label}</span>
                    <strong>{value}</strong>
                    <ArrowUpRight className="hubarrow" size={14} />
                  </button>
                ))}
              </div>
              <section className="hero">
                <div className="heroart" aria-hidden="true">
                  <Orbit size={160} strokeWidth={0.65} />
                </div>
                <div className="eyebrow">01 / YOUR DIRECTION</div>
                <h2>What will you become next?</h2>
                <p>Set a goal. Make the next step meaningful.</p>
                <button className="primary" onClick={()=>setPage("Agent")}>Plan with EVO <ArrowUpRight size={16}/></button>
                {state.goal && (
                  <p className="saved">Current goal: {state.goal}</p>
                )}
              </section>
              <div className="cards">
                <section className="panel">
                  <div className="eyebrow">02 / NEXT MOVE</div>
                  <h2>
                    {next
                      ? next.title
                      : state.goal
                        ? "Review your progress"
                        : "Choose your direction"}
                  </h2>
                  <p>
                    {next
                      ? "Your first unfinished task, based on your own action queue."
                      : state.goal
                        ? "Add a small action you can complete."
                        : "Tell EVO what you want to learn."}
                  </p>
                  {next && <button className="primary" disabled={busy} onClick={()=>void setState(s=>({...s,tasks:s.tasks.map(t=>t.id===next.id?{...t,done:true}:t)}))}>Mark complete <CircleCheck size={16}/></button>}
                  <button
                    className="secondary"
                    onClick={() => setPage("Tasks")}
                  >
                    Open tasks <ArrowRight size={16} />
                  </button>
                </section>
                <section className="panel">
                  <div className="eyebrow">03 / PROGRESS</div>
                  <div className="metric">
                    {completed}
                    <span> / {state.tasks.length}</span>
                  </div>
                  <p>Tasks completed</p>
                  <progress
                    aria-label="Task completion"
                    value={completed}
                    max={state.tasks.length || 1}
                  />
                  <small>Task completion is not a measure of mastery.</small>
                </section>
              </div>
              <section className="panel">
                <div className="eyebrow">04 / ACTION QUEUE</div>
                <h2>Your next steps</h2>
                {state.tasks.filter(t=>!t.done).slice(0,5).map(t=><p key={t.id}>{t.title}</p>)}<button className="secondary" onClick={()=>setPage("Agent")}>Plan next steps with EVO</button>
              </section>
              
              <div className="hubdetails">
                <section className="panel">
                  <div className="eyebrow">05 / RECENT UPDATES</div>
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
              <button className="primary" onClick={()=>setPage("Agent")}>Plan with EVO <ArrowUpRight size={16}/></button>
              <p>
                All saved steps across your goals, in the order you added them.
              </p>
              {state.tasks.length>0 && <ol>{state.tasks.map(t=><li key={t.id}><span className={t.done?"finished":""}>{t.title}</span> — {t.done?"Completed":"Pending"}</li>)}</ol>}
              <button className="secondary" onClick={() => setPage("Tasks")}>
                Manage steps <ArrowRight size={16} />
              </button>
            </section>
          )}
          {page === "Learn" && !connected && <LearningLibrary/>}
          {page === "Learn" && connected && <p className="notice">The local learning library is available in demo mode only. Cloud library synchronization is not implemented.</p>}
          {page === "Learn" && (
            <Study state={state} busy={busy} onTask={(title)=>setState(s=>({...s,tasks:[...s.tasks,{id:crypto.randomUUID(),title,done:false}]}))}/>
          )}
          {page === "Profile" && <div className="profile-layout">
            <ProfileForm key={`${connected}:${state.name}:${state.level}:${state.subjects}:${state.language}:${state.pace}:${state.style}`} state={state} busy={busy} save={profile=>setState(s=>({...s,...profile}))}/>
            <section className="panel profile"><h2>Memory & privacy</h2><p>Review or clear your saved learning context. Manage chat sync in Agent history.</p><button className="secondary" onClick={()=>setPage("Memory")}>Manage context <ArrowRight size={16}/></button></section>
            <section className="panel profile"><h2>Account</h2><p>{connected?"Cloud workspace":"Guest workspace"}</p>{connected?<><button className="secondary" disabled={busy} onClick={()=>void refresh()}>Refresh workspace</button><button className="secondary" disabled={busy} onClick={async()=>{await logout();setGuest(false);setPage("Agent")}}>Sign out</button></>:<button className="secondary" onClick={()=>{setGuest(false);setPage("Agent")}}>Sign in</button>}</section>
          </div>}
          {page === "Memory" && (
            <section className="panel">
              <h2>Workspace context</h2>
              <p>
                {connected ? "Your profile, goal and tasks are stored in your cloud account." : "Your profile, goal and tasks are stored on this device."} Type review in Agent to revisit answers. Enable sync in conversation history to keep answers across devices.
              </p>
              <Backup state={state} local={!connected} busy={busy} save={data=>setState(data)}/>
              <button
                className="secondary"
                disabled={busy}
                onClick={async () => {
                  if (
                    window.confirm(
                      connected?"Clear your cloud profile, goal, tasks and synced conversations?":"Clear the local profile, goal, tasks and conversation history?",
                    )
                  ) {
                    if(await setState(initial)){
                      setDraft("");
                      if(!connected){try{clearLocalChats()}catch{window.alert("Browser storage blocked clearing the chat history.")}}
                    }
                  }
                }}
              >
                Clear current workspace
              </button>
            </section>
          )}
          {error && <p className="notice" role="alert">{error}</p>}
          {busy && <p role="status">Saving or loading workspace…</p>}
        </main>
      </div>

    </div>
  );
}
createRoot(document.getElementById("root")!).render(<AppBoundary>{recoveryLink?<Recovery/>:<><App /><AndroidUpdate /></>}</AppBoundary>);

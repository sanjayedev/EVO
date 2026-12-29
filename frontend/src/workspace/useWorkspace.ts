import { useState, useRef, useEffect, type SetStateAction } from "react";
import { decode, initial, transition, type Workspace } from "./model";
import {
  readCloud,
  request,
  signIn,
  signOut,
  register,
  takeOAuthCallback,
  restoreSession,
  onboardingComplete,
  markOnboardingComplete,
} from "./cloud";
export { initial };
const key = "evo.workspace.v1";
function load() {
  try {
    return decode(JSON.parse(localStorage.getItem(key) || "null"));
  } catch {
    return initial;
  }
}
export function useWorkspace() {
  const [state, write] = useState(load);
  const current = useRef(state);
  const session = useRef("");
  const lock = useRef(false);
  const [connected, setConnected] = useState(false);
  const [onboarded, setOnboarded] = useState(false);
  function finishOnboarding() {
    markOnboardingComplete(session.current);
    setOnboarded(true);
  }
  const [authReady, setAuthReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function commit(w: Workspace) {
    current.current = w;
    write(w);
  }
  async function run(fn: () => Promise<void>) {
    if (lock.current) {
      setError(
        "Another operation is in progress. Please try again when it finishes.",
      );
      return false;
    }
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await fn();
      return true;
    } catch (e) {
      setError(
        e instanceof TypeError ||
          (e instanceof Error && e.name === "TimeoutError")
          ? "Cloud connection unavailable. Retry or use the separate local workspace."
          : e instanceof Error
            ? e.message
            : "Request failed",
      );
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function setState(action: SetStateAction<Workspace>) {
    return run(async () => {
      const old = current.current;
      const next =
        !session.current && typeof action !== "function"
          ? action
          : transition(
              old,
              typeof action === "function" ? action(old) : action,
              new Date().toISOString(),
            );
      if (!session.current) {
        try {
          localStorage.setItem(key, JSON.stringify(next));
        } catch {
          throw new Error(
            "Browser storage unavailable. Changes were not saved.",
          );
        }
        commit(next);
        return;
      }
      const t = session.current;
      try {
        if (next === initial) {
          await request(t, "/workspace", "DELETE");
          commit(initial);
          return;
        }
        if (
          old.name !== next.name ||
          old.level !== next.level ||
          old.goal !== next.goal ||
          old.subjects !== next.subjects ||
          old.language !== next.language ||
          old.pace !== next.pace ||
          old.style !== next.style
        )
          await request(t, "/students/me", "PUT", {
            name: next.name,
            level: next.level,
            goal: next.goal,
            subjects: next.subjects,
            language: next.language,
            pace: next.pace,
            style: next.style,
          });
        for (const item of old.tasks) {
          const n = next.tasks.find((x) => x.id === item.id);
          if (!n) await request(t, "/tasks/" + item.id, "DELETE");
          else if (n.done !== item.done)
            await request(t, "/tasks/" + item.id, "PATCH", { done: n.done });
        }
        for (const item of next.tasks.filter(
          (x) => !old.tasks.some((y) => y.id === x.id),
        ))
          await request(t, "/tasks", "POST", { title: item.title });
        commit({ ...(await readCloud(t)), updates: next.updates });
      } catch (e) {
        try {
          commit(await readCloud(t));
        } catch {
          /* retain last confirmed state */
        }
        throw e;
      }
    });
  }
  function savePlan(goal: string, titles: string[]) {
    if (!session.current)
      return setState((s) => ({
        ...s,
        goal,
        tasks: [
          ...s.tasks,
          ...titles
            .filter((title) => !s.tasks.some((t) => t.title === title))
            .map((title) => ({ id: crypto.randomUUID(), title, done: false })),
        ],
      }));
    return run(async () => {
      const data = (await request(session.current, "/plans", "POST", {
        goal,
        steps: titles.map((title) => ({ title })),
      })) as { profile: object; tasks: unknown };
      const next = decode({ ...data.profile, tasks: data.tasks });
      if (next === initial)
        throw new Error("Unable to confirm plan. Refresh your workspace.");
      commit(transition(current.current, next, new Date().toISOString()));
    });
  }
  useEffect(() => {
    let active = true;
    void (async () => {
      const callback = takeOAuthCallback();
      try {
        const token = callback.token || (await restoreSession());
        if (token) {
          const workspace = await readCloud(token);
          if (active) {
            session.current = token;
            commit(workspace);
            setOnboarded(onboardingComplete(token));
            setConnected(true);
          }
        }
        if (callback.error && active) setError(callback.error);
      } catch (e) {
        if (active)
          setError(
            e instanceof Error ? e.message : "Unable to restore your session.",
          );
      } finally {
        if (active) setAuthReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);
  async function login(email: string, password: string) {
    await run(async () => {
      const t = await signIn(email, password);
      const w = await readCloud(t);
      session.current = t;
      commit(w);
      setOnboarded(onboardingComplete(t));
      setConnected(true);
    });
  }
  async function signup(
    email: string,
    password: string,
  ): Promise<"connected" | "verify" | "failed"> {
    let result: "connected" | "verify" = "verify";
    const ok = await run(async () => {
      const t = await register(email, password);
      if (t) {
        const w = await readCloud(t);
        session.current = t;
        commit(w);
        setOnboarded(onboardingComplete(t));
        setConnected(true);
        result = "connected";
      }
    });
    return ok ? result : "failed";
  }
  async function logout() {
    await run(async () => {
      try {
        await signOut(session.current);
      } finally {
        session.current = "";
        setOnboarded(false);
        setConnected(false);
        commit(load());
      }
    });
  }
  async function refresh() {
    await run(async () => {
      if (session.current) commit(await readCloud(session.current));
    });
  }
  async function historyRequest(method: string, body?: unknown) {
    if (!session.current) throw new Error("Sign in to sync.");
    return request(session.current, "/history", method, body);
  }
  return {
    historyRequest,
    libraryRequest: async (method: string, body?: unknown) => {
      if (!session.current) throw Error("Sign in to sync.");
      return request(session.current, "/library", method, body);
    },
    state,
    setState,
    savePlan,
    error,
    clearError: () => setError(""),
    busy,
    connected,
    authReady,
    login,
    signup,
    logout,
    refresh,
    onboarded,
    finishOnboarding,
  };
}

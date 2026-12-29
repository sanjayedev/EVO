import { decode, type Workspace } from "./model";
export const auth = "https://hxyqdamzhuenzpzgjoza.supabase.co/auth/v1";
const api = new URL("/rest/v1/rpc/evo_workspace", auth);
export const key = "sb_publishable_3WXxc6WeMF7IsBhdv_1SNA__ruriRLo";
const storageKey = "evo.auth.session.v1";
type Tokens = {
  access_token: string;
  refresh_token: string;
  expires_in?: number;
};
type Session = { accessToken: string; refreshToken: string; expiresAt: number };
let memory: Session | null = null;
function remember(tokens: Tokens): string {
  if (!tokens.access_token || !tokens.refresh_token)
    throw new Error("Incomplete authentication session.");
  memory = {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiresAt:
      Date.now() +
      Math.max(
        1,
        Number.isFinite(tokens.expires_in) ? Number(tokens.expires_in) : 3600,
      ) *
        1000,
  };
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(memory));
  } catch {
    /* Browser storage can be disabled. */
  }
  return memory.accessToken;
}
function existing(): Session | null {
  if (memory) return memory;
  try {
    const value = JSON.parse(
      sessionStorage.getItem(storageKey) || "null",
    ) as Session | null;
    if (
      value &&
      typeof value.accessToken === "string" &&
      typeof value.refreshToken === "string" &&
      Number.isFinite(value.expiresAt)
    ) {
      memory = value;
      return memory;
    }
  } catch {
    /* Missing storage or malformed session. */
  }
  return null;
}
function clearSession() {
  memory = null;
  try {
    sessionStorage.removeItem(storageKey);
  } catch {
    /* Storage disabled. */
  }
}
class InvalidRefresh extends Error {}
async function tokenRequest(grant: string, body: unknown): Promise<Tokens> {
  const r = await fetch(auth + "/token?grant_type=" + grant, {
    method: "POST",
    signal: AbortSignal.timeout(15000),
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const data = await r.json().catch(() => ({}));
    const code = data.error_code || data.code;
    if (grant === "refresh_token" && (r.status === 400 || r.status === 401))
      throw new InvalidRefresh("Session expired. Sign in again.");
    if (code === "email_not_confirmed")
      throw new Error("Confirm your email before signing in.");
    if (r.status === 429)
      throw new Error("Too many sign-in attempts. Try again later.");
    throw new Error(
      r.status === 400 || r.status === 401
        ? "Invalid credentials or expired session. Please sign in again."
        : "Authentication service unavailable.",
    );
  }
  return r.json() as Promise<Tokens>;
}
let renewal: Promise<string> | null = null;
function renew(): Promise<string> {
  if (renewal) return renewal;
  renewal = renewOnce().finally(() => {
    renewal = null;
  });
  return renewal;
}
async function renewOnce(): Promise<string> {
  const session = existing();
  if (!session) throw new Error("Sign in to continue.");
  try {
    return remember(
      await tokenRequest("refresh_token", {
        refresh_token: session.refreshToken,
      }),
    );
  } catch (e) {
    if (e instanceof InvalidRefresh) clearSession();
    throw e;
  }
}
async function validToken(fallback = ""): Promise<string> {
  const session = existing();
  if (!session) return fallback;
  return Date.now() < session.expiresAt - 60000 ? session.accessToken : renew();
}
export async function signIn(email: string, password: string): Promise<string> {
  return remember(await tokenRequest("password", { email, password }));
}
export function takeOAuthCallback(): { token: string; error: string } {
  const params = new URLSearchParams(window.location.hash.slice(1));
  const token = params.get("access_token") || "";
  const error = params.get("error") || "";
  if (token || error)
    window.history.replaceState(
      null,
      "",
      window.location.pathname + window.location.search,
    );
  if (!token)
    return {
      token: "",
      error: error ? "The provider sign-in was cancelled or denied." : "",
    };
  try {
    return {
      token: remember({
        access_token: token,
        refresh_token: params.get("refresh_token") || "",
        expires_in: Number(params.get("expires_in") || 3600),
      }),
      error: "",
    };
  } catch {
    return {
      token: "",
      error: "Unable to restore the provider session. Try signing in again.",
    };
  }
}
export async function restoreSession(): Promise<string> {
  if (!existing()) return "";
  return validToken();
}
export async function request(
  token: string,
  path: string,
  method = "GET",
  body?: unknown,
): Promise<unknown> {
  const taskId = path.startsWith("/tasks/") ? path.slice(7) : "";
  const action = method + " " + (taskId ? "/tasks" : path);
  const payload = taskId ? { ...(body as object), id: taskId } : (body ?? {});
  const send = (bearer: string) =>
    fetch(
      path === "/library"
        ? new URL("evo_library", api)
        : path === "/history" || action === "DELETE /workspace"
          ? new URL("evo_history", api)
          : api,
      {
        signal: AbortSignal.timeout(20000),
        method: "POST",
        headers: {
          apikey: key,
          Authorization: "Bearer " + bearer,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ action, payload }),
      },
    );
  let r = await send(await validToken(token));
  if (r.status === 401 && existing()) r = await send(await renew());
  if (!r.ok)
    throw new Error(
      "Cloud request failed (" +
        r.status +
        ")." +
        (r.status === 401 ? " Please sign in again." : ""),
    );
  return r.status === 204 ? null : r.json();
}
export async function readCloud(token: string): Promise<Workspace> {
  const data = (await request(token, "/overview")) as {
    profile: object;
    tasks: unknown;
  };
  const workspace = decode({ ...data.profile, tasks: data.tasks, updates: [] });
  if (workspace.tasks !== data.tasks)
    throw new Error("Could not verify your cloud workspace. Try again.");
  return workspace;
}
export async function signOut(token: string): Promise<void> {
  try {
    if (token) {
      const t = await validToken(token);
      const r = await fetch(auth + "/logout", {
        method: "POST",
        signal: AbortSignal.timeout(15000),
        headers: { apikey: key, Authorization: "Bearer " + t },
      });
      if (!r.ok) throw new Error("Remote sign-out could not be confirmed.");
    }
  } finally {
    clearSession();
  }
}
export async function register(
  email: string,
  password: string,
): Promise<string> {
  const r = await fetch(
    auth +
      "/signup?redirect_to=" +
      encodeURIComponent(window.location.origin + window.location.pathname),
    {
      method: "POST",
      signal: AbortSignal.timeout(15000),
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    },
  );
  if (!r.ok) {
    const body = await r.json().catch(() => ({}));
    const code = body.error_code || body.code || "";
    const messages: Record<string, string> = {
      over_email_send_rate_limit:
        "Confirmation email limit reached. Please wait before trying again.",
      over_request_rate_limit: "Too many requests. Please try again later.",
      weak_password: "Choose a stronger password.",
      validation_failed: "Check your email address and password format.",
      signup_disabled: "Registration is currently disabled.",
      email_address_invalid: "Enter a valid email address.",
    };
    throw new Error(
      messages[code] ||
        (r.status === 429
          ? "Too many registration attempts. Please try again later."
          : "Registration failed (" +
            r.status +
            "). Please check your details or contact support."),
    );
  }
  const data = await r.json();
  return data.access_token && data.refresh_token ? remember(data) : "";
}
// Store only an onboarding completion flag, scoped to the authenticated account.
export function onboardingKey(token: string): string {
  try {
    const part = token.split(".")[1];
    if (!part) return "";
    const claims = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof claims.sub === "string" ? "evo.onboarding." + claims.sub : "";
  } catch {
    return "";
  }
}
export function onboardingComplete(token: string): boolean {
  try {
    const k = onboardingKey(token);
    return !!k && localStorage.getItem(k) === "1";
  } catch {
    return false;
  }
}
export function markOnboardingComplete(token: string) {
  try {
    const k = onboardingKey(token);
    if (k) localStorage.setItem(k, "1");
  } catch {
    /* Storage unavailable. */
  }
}

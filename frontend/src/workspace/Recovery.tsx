import { useEffect, useState, type FormEvent } from "react";
import { auth, key } from "./cloud";

const params = new URLSearchParams(location.search);
const code = params.get("code");
export const recoveryLink =
  !!code ||
  params.has("recover") ||
  new URLSearchParams(location.hash.slice(1)).get("type") === "recovery";
const home = location.origin + location.pathname;

// Keep recovery tokens in memory only. The verifier must survive a new tab.
const memory = new Map<string, string>();
async function createClient() {
  const { AuthClient } = await import("@supabase/auth-js");
  return new AuthClient({
    url: auth,
    headers: { apikey: key },
    flowType: "pkce",
    storageKey: "evo.reset",
    autoRefreshToken: false,
    detectSessionInUrl: false,
    storage: {
      getItem: (k) =>
        k.endsWith("-code-verifier")
          ? localStorage.getItem(k)
          : (memory.get(k) ?? null),
      setItem(k, v) {
        if (k.endsWith("-code-verifier")) localStorage.setItem(k, v);
        else memory.set(k, v);
      },
      removeItem(k) {
        if (k.endsWith("-code-verifier")) localStorage.removeItem(k);
        else memory.delete(k);
      },
    },
  });
}
let client: ReturnType<typeof createClient> | undefined;
const getClient = () => (client ??= createClient());

export function Recovery({
  initialEmail = "",
  back,
}: {
  initialEmail?: string;
  back?: () => void;
}) {
  const [stage, setStage] = useState<
    "request" | "sent" | "checking" | "change" | "done"
  >(recoveryLink ? "checking" : "request");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!recoveryLink) return;
    history.replaceState(null, "", location.pathname);
    void (async () => {
      try {
        if (!code) throw Error();
        const result = await (await getClient()).exchangeCodeForSession(code);
        if (
          result.error ||
          !result.data.session
        )
          throw Error();
        setStage("change");
      } catch {
        setStage("request");
        setError(
          "This link is expired or belongs to another browser. Request a new link here.",
        );
      }
    })();
  }, []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const sdk = await getClient();
      if (stage === "request") {
        const result = await sdk.resetPasswordForEmail(
          String(data.get("email")).trim(),
          { redirectTo: home + "?recover=1" },
        );
        if (result.error) throw result.error;
        setStage("sent");
      } else if (stage === "change") {
        const password = String(data.get("password"));
        if (password !== data.get("confirm")) {
          setError("Passwords do not match.");
          return;
        }
        const result = await sdk.updateUser({ password });
        if (result.error) throw result.error;
        setStage("done");
        sessionStorage.removeItem("evo.auth.session.v1");
        sessionStorage.removeItem("evo.demo");
        void sdk
          .signOut({ scope: "local" })
          .catch(() => {})
          .finally(() => memory.clear());
      }
    } catch (err) {
      setError(
        (err as { status?: number })?.status === 429
          ? "Too many attempts. Wait before trying again."
          : stage === "change"
            ? "Could not update your password. Try a different password or request a fresh link."
            : "Could not request a link. Check your connection and browser storage.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="access-screen registration-screen">
      <section className="access-card login-card registration-card">
        <div className="login-kicker">EVO / Account</div>
        <h1>
          {
            {
              request: "Reset password",
              sent: "Check your email",
              checking: "Checking link…",
              change: "New password",
              done: "Password updated",
            }[stage]
          }
        </h1>
        {stage === "sent" && (
          <p role="status">
            If the account exists, open the newest link in this browser on this
            device.
          </p>
        )}
        {stage === "done" && (
          <p role="status">Sign in with your new password.</p>
        )}
        {(stage === "request" || stage === "change") && (
          <form onSubmit={submit}>
            {stage === "request" ? (
              <label>
                Email address
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  defaultValue={initialEmail}
                  required
                />
              </label>
            ) : (
              <>
                {["password", "confirm"].map((name) => (
                  <label key={name}>
                    {name === "password"
                      ? "New password · 8+ characters"
                      : "Confirm password"}
                    <input
                      required
                      minLength={8}
                      type="password"
                      name={name}
                      autoComplete="new-password"
                    />
                  </label>
                ))}
              </>
            )}
            <button className="primary" disabled={busy}>
              {busy
                ? "Please wait…"
                : stage === "request"
                  ? "Send reset link"
                  : "Update password"}
            </button>
          </form>
        )}
        {error && (
          <p role="alert" className="auth-error">
            {error}
          </p>
        )}
        <button
          type="button"
          className="access-link"
          disabled={busy}
          onClick={() => (back ? back() : location.replace(home))}
        >
          Back to sign in
        </button>
      </section>
    </main>
  );
}

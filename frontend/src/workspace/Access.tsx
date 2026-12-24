import { Recovery } from "./Recovery";
import { useState, type FormEvent } from "react";
import {
  Orbit,
  ArrowRight,
  Eye,
  EyeOff,
  Mail,
  LockKeyhole,
  AlertCircle,
} from "lucide-react";

export function Access({
  busy,
  error,
  login,
  createAccount,
  onGuest,
  clearError,
}: {
  busy: boolean;
  error: string;
  login: (email: string, password: string) => Promise<void>;
  createAccount: (
    email: string,
    password: string,
  ) => Promise<"connected" | "verify" | "failed">;
  onGuest: () => void;
  clearError: () => void;
}) {
  const [signup, setSignup] = useState(false),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [pending, setPending] = useState(false),
    [message, setMessage] = useState(""),
    [verify, setVerify] = useState(false),
    [visible, setVisible] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (pending || busy) return;
    clearError();
    setMessage("");
    setPending(true);
    try {
      if (signup) {
        const result = await createAccount(email.trim(), password);
        if (result === "verify") setVerify(true);
      } else await login(email.trim(), password);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Request failed");
    } finally {
      setVisible(false);
      setPending(false);
    }
  }
  const [recover, setRecover] = useState(() =>
    new URLSearchParams(location.search).has("reset"),
  );
  if (recover)
    return (
      <Recovery
        initialEmail={email}
        back={() => {
          history.replaceState(null, "", location.pathname);
          setRecover(false);
        }}
      />
    );
  if (verify)
    return (
      <main className="access-screen registration-screen">
        <section className="access-card login-card registration-card">
          <Orbit size={32} />
          <h1>Check your email.</h1>
          <p>
            Open the confirmation link sent to {email} to continue to your
            learning setup.
          </p>
          <button
            className="secondary"
            onClick={() => {
              setVerify(false);
              clearError();
              setSignup(false);
              setMessage("");
            }}
          >
            Back to sign in
          </button>
        </section>
      </main>
    );
  if (signup)
    return (
      <main className="access-screen registration-screen">
        <div className="registration-layout">
          <div className="registration-top">
            <div className="login-wordmark">
              <Orbit size={26} /> EVO <small>/ OS</small>
            </div>
            <button
              type="button"
              className="access-link"
              disabled={pending || busy}
              onClick={() => {
                clearError();
                setSignup(false);
                setPassword("");
                setVisible(false);
                setMessage("");
              }}
            >
              Back to sign in
            </button>
          </div>
          <section className="access-card login-card registration-card">
            <div className="registration-step">
              <span>01 / ACCOUNT</span>
              <span>02 / LEARNING CONTEXT</span>
            </div>
            <h1>Start something new.</h1>
            <p>Create your account. Make learning your own.</p>
            <form onSubmit={submit} aria-busy={busy || pending}>
              <label>
                Email address
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </label>
              <label>
                Create password
                <div className="auth-field">
                  <LockKeyhole size={17} />
                  <input
                    type={visible ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    aria-label={visible ? "Hide password" : "Show password"}
                    aria-pressed={visible}
                    onClick={() => setVisible((v) => !v)}
                  >
                    {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </label>
              <button className="primary" disabled={busy || pending}>
                {pending ? "Creating account…" : "Create account"}
                <ArrowRight size={16} />
              </button>
            </form>
            {(message || error) && (
              <div className="auth-error" role="alert">
                <AlertCircle size={18} />
                <span>{message || error}</span>
              </div>
            )}
            <div className="auth-switch">
              <span>Already have an account?</span>
              <button
                type="button"
                disabled={pending || busy}
                onClick={() => {
                  clearError();
                  setSignup(false);
                  setPassword("");
                  setVisible(false);
                  setMessage("");
                }}
              >
                Sign in
              </button>
            </div>
          </section>
        </div>
      </main>
    );
  return (
    <main className="access-screen login-screen">
      <div className="login-layout">
        <section className="login-brand">
          <div className="login-wordmark">
            <Orbit size={28} /> EVO <small>/ OS</small>
          </div>
          <div className="login-orbit" aria-hidden="true">
            <Orbit size={220} strokeWidth={0.45} />
          </div>
          <div className="login-statement">
            <h2>
              Learning,
              <br />
              in your own orbit.
            </h2>
            <p>A workspace that adapts to the way you learn.</p>
          </div>
        </section>
        <section className="access-card login-card">
          <span className="login-kicker">EVO / LEARNING INTELLIGENCE</span>
          <h1>{signup ? "Create your EVO account" : "Welcome back."}</h1>
          <p>
            {signup
              ? "Start your learning journey."
              : "Sign in to your learning workspace."}
          </p>
          <form onSubmit={submit} aria-busy={busy || pending}>
            <label>
              Email address
              <div className="auth-field">
                <Mail size={17} />
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoCapitalize="none"
                  spellCheck={false}
                />
              </div>
            </label>
            <label>
              Password
              <div className="auth-field">
                <LockKeyhole size={17} />
                <input
                  type={visible ? "text" : "password"}
                  autoComplete={signup ? "new-password" : "current-password"}
                  required
                  minLength={signup ? 8 : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  className="password-toggle"
                  aria-label={visible ? "Hide password" : "Show password"}
                  aria-pressed={visible}
                  onClick={() => setVisible((v) => !v)}
                >
                  {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
            <button className="primary" disabled={busy || pending}>
              {pending || busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
          {(message || error) && (
            <div className="auth-error" role="alert">
              <AlertCircle size={18} />
              <span>{message || error}</span>
            </div>
          )}
          {location.hostname === "localhost" &&
          location.protocol === "https:" ? (
            <a
              className="access-link"
              href="https://sanjayedev.github.io/EVO/?reset=1"
              target="_blank"
              rel="noopener noreferrer"
            >
              Reset password in browser
            </a>
          ) : (
            <button
              className="access-link"
              type="button"
              disabled={busy || pending}
              onClick={() => {
                setPassword("");
                clearError();
                setRecover(true);
              }}
            >
              Forgot password?
            </button>
          )}
          <div className="auth-switch">
            <span>
              {signup ? "Already have an account?" : "Don’t have an account?"}
            </span>{" "}
            <button
              type="button"
              disabled={busy || pending}
              onClick={() => {
                clearError();
                setSignup((v) => !v);
                setMessage("");
                setPassword("");
                setVisible(false);
              }}
            >
              {signup ? "Sign in" : "Sign up"}
            </button>
          </div>
          <button
            className="access-link"
            disabled={busy || pending}
            onClick={onGuest}
          >
            Try demo — no account required
          </button>
          <small className="auth-demo-note">
            Local work stays in this browser. Export a backup from Profile.
          </small>
        </section>
      </div>
    </main>
  );
}
export function Onboarding({
  busy,
  error,
  onFinish,
  onSkip,
}: {
  busy: boolean;
  error: string;
  onFinish: (level: string, goal: string) => Promise<void>;
  onSkip: () => void;
}) {
  const [level, setLevel] = useState(""),
    [goal, setGoal] = useState("");
  return (
    <main className="access-screen">
      <section className="access-card">
        <Orbit size={36} />
        <div className="registration-step">
          <span>01 / ACCOUNT ✓</span>
          <span style={{ borderColor: "#c8c2b6", color: "#c8c2b6" }}>
            02 / LEARNING CONTEXT
          </span>
        </div>
        <h1>Make EVO yours.</h1>
        <p>Two optional questions to get started.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void onFinish(level, goal.trim());
          }}
        >
          <label>Where are you in your learning journey?</label>
          <div className="onboard-options">
            {[
              "School",
              "College",
              "Independent learner",
              "Exam preparation",
            ].map((v) => (
              <button
                key={v}
                type="button"
                className="secondary"
                aria-pressed={level === v}
                onClick={() => setLevel(v)}
              >
                {v}
              </button>
            ))}
          </div>
          <label>
            What do you want to achieve?
            <textarea
              maxLength={240}
              rows={3}
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="Your learning goal"
            />
          </label>
          <button className="primary" disabled={busy}>
            Enter EVO <ArrowRight size={16} />
          </button>
        </form>
        {error && <p role="alert">{error}</p>}
        <button className="access-link" disabled={busy} onClick={onSkip}>
          Skip for now
        </button>
      </section>
    </main>
  );
}

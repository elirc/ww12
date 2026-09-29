"use client";

import { useState } from "react";

export function LoginForm() {
  const [email, setEmail] = useState("lead@acme.test");
  const [password, setPassword] = useState("password123");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setError(null);

    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password }),
    });

    const payload = await response.json();

    if (!response.ok) {
      setError(payload.error?.message ?? "Sign-in failed.");
      setIsSubmitting(false);
      return;
    }

    window.location.href = "/inbox";
  }

  return (
    <form className="glass-panel panel-strong w-full max-w-md rounded-[28px] p-8" onSubmit={onSubmit}>
      <div className="space-y-2">
        <p className="font-mono text-xs uppercase tracking-[0.28em] text-[var(--muted)]">Workspace Login</p>
        <h1 className="text-3xl font-semibold tracking-tight text-[var(--foreground)]">Sign in to OmniInbox</h1>
        <p className="text-sm leading-6 text-[var(--muted)]">
          Demo accounts are seeded for org admin, lead, agent, viewer, and bot users.
        </p>
      </div>

      <div className="mt-8 space-y-4">
        <label className="block">
          <span className="mb-2 block text-sm font-medium">Email</span>
          <input
            className="w-full rounded-2xl border border-[var(--border)] bg-white/80 px-4 py-3 outline-none ring-0 transition focus:border-[var(--accent)]"
            name="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>

        <label className="block">
          <span className="mb-2 block text-sm font-medium">Password</span>
          <input
            className="w-full rounded-2xl border border-[var(--border)] bg-white/80 px-4 py-3 outline-none ring-0 transition focus:border-[var(--accent)]"
            name="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
      </div>

      {error ? <p className="mt-4 text-sm text-[var(--danger)]">{error}</p> : null}

      <button
        className="mt-6 w-full rounded-2xl bg-[var(--foreground)] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#122323] disabled:cursor-not-allowed disabled:opacity-60"
        disabled={isSubmitting}
        type="submit"
      >
        {isSubmitting ? "Signing in..." : "Sign in"}
      </button>

      <div className="mt-6 rounded-2xl bg-[var(--accent-soft)] p-4 text-sm leading-6 text-[var(--foreground)]">
        <p className="font-medium">Useful demo logins</p>
        <p>`lead@acme.test`, `agent@acme.test`, `viewer@acme.test`, `bot@acme.test`</p>
        <p>Password: `password123`</p>
      </div>
    </form>
  );
}

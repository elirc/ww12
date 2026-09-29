import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getSessionFromToken } from "@/lib/auth/session";
import { SESSION_COOKIE_NAME } from "@/lib/config";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const cookieStore = await cookies();
  const session = await getSessionFromToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  if (session) {
    redirect("/inbox");
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-10">
      <div className="grid w-full max-w-6xl gap-10 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="flex flex-col justify-center">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-[var(--muted)]">Omnichannel Support</p>
          <h1 className="mt-5 max-w-2xl text-5xl font-semibold leading-[1.05] tracking-tight text-[var(--foreground)]">
            One conversation record, every customer touchpoint, explicit ownership.
          </h1>
          <p className="mt-6 max-w-xl text-base leading-8 text-[var(--muted)]">
            This build models email, chat, SMS, and social messages as events inside a single conversation aggregate,
            then layers in assignment history, SLA deadlines, notes, canned responses, and a contact-wide timeline.
          </p>

          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {[
              ["Conversation-first", "Thread coherence survives channel switching."],
              ["Tenant-aware", "Every repository query stays scoped by organization."],
              ["Reviewable RBAC", "Auth and permissions live in named middleware and services."],
            ].map(([title, copy]) => (
              <article key={title} className="glass-panel rounded-[24px] p-5">
                <p className="text-sm font-semibold">{title}</p>
                <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{copy}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="flex items-center justify-center">
          <LoginForm />
        </section>
      </div>
    </main>
  );
}

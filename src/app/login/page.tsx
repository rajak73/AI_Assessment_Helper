"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { signIn } from "next-auth/react";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";

  const [email, setEmail] = useState("priya@novabootcamp.dev");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    setLoading(false);
    if (res?.error) {
      setError("Incorrect email or password.");
      return;
    }
    router.push(callbackUrl);
    router.refresh();
  }

  return (
    <div className="grid min-h-screen place-items-center bg-paper px-5">
      <div className="w-full max-w-[400px] rounded-2xl border border-border bg-paper-raised p-9 shadow-[0_4px_24px_var(--shadow-strong)]">
        <div className="mb-1.5 flex items-center gap-2.5">
          <div className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-lg bg-accent font-display text-base text-white">
            G
          </div>
          <div className="font-display text-[17px]">Guidance OS</div>
        </div>
        <div className="mb-6 text-[12.5px] text-ink-faint">
          Sign in to your mentor or admin account.
        </div>

        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div>
            <label className="mb-1.5 block text-[12.5px] font-semibold">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-border bg-paper px-3 py-2.5 text-[13.5px] outline-none focus:border-accent"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[12.5px] font-semibold">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="demo1234"
              className="w-full rounded-lg border border-border bg-paper px-3 py-2.5 text-[13.5px] outline-none focus:border-accent"
            />
          </div>

          {error && (
            <div className="rounded-lg bg-critical-soft px-3 py-2 text-[12.5px] text-critical">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-1 w-full rounded-lg bg-accent py-2.5 text-[13.5px] font-semibold text-white hover:bg-accent-ink disabled:opacity-50"
          >
            {loading ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <div className="mt-5 text-center text-[12.5px] text-ink-faint">
          New organization?{" "}
          <Link href="/signup" className="font-semibold text-accent-ink underline">
            Set up your workspace
          </Link>
        </div>

        <div className="mt-4 rounded-lg border border-border-soft bg-paper px-3.5 py-3 text-[11.5px] leading-relaxed text-ink-faint">
          <b className="text-ink-soft">Demo accounts</b> (password:{" "}
          <code className="text-ink">demo1234</code>)
          <br />
          priya@novabootcamp.dev — mentor, Nova Bootcamp
          <br />
          fatima@brightminds.dev — admin, Bright Minds Academy
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

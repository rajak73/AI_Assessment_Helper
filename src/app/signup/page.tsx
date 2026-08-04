"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { signIn } from "next-auth/react";

const REGIONS = ["India (Mumbai)", "EU (Frankfurt)", "US (Virginia)"];

export default function SignupPage() {
  const router = useRouter();
  const [orgName, setOrgName] = useState("");
  const [region, setRegion] = useState(REGIONS[0]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgName, region, name, email, password }),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Could not create your organization.");
        return;
      }

      const signInRes = await signIn("credentials", { email, password, redirect: false });
      if (signInRes?.error) {
        router.push("/login");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Something went wrong. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-paper px-5 py-10">
      <div className="w-full max-w-[440px] rounded-2xl border border-border bg-paper-raised p-9 shadow-[0_4px_24px_var(--shadow-strong)]">
        <div className="mb-1.5 flex items-center gap-2.5">
          <div className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-lg bg-accent font-display text-base text-white">
            G
          </div>
          <div className="font-display text-[17px]">Guidance OS</div>
        </div>
        <div className="mb-6 text-[12.5px] text-ink-faint">
          Set up your organization — every institution gets its own isolated
          workspace, mentors, students, and data.
        </div>

        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <div>
            <label className="mb-1.5 block text-[12.5px] font-semibold">
              Organization name
            </label>
            <input
              required
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              placeholder="e.g. Riverside Institute of Technology"
              className="w-full rounded-lg border border-border bg-paper px-3 py-2.5 text-[13.5px] outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[12.5px] font-semibold">Data region</label>
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="w-full rounded-lg border border-border bg-paper px-3 py-2.5 text-[13.5px] outline-none focus:border-accent"
            >
              {REGIONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </div>

          <div className="h-px bg-border-soft" />

          <div>
            <label className="mb-1.5 block text-[12.5px] font-semibold">Your name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-border bg-paper px-3 py-2.5 text-[13.5px] outline-none focus:border-accent"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[12.5px] font-semibold">Work email</label>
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
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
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
            {loading ? "Creating your organization…" : "Create organization"}
          </button>
        </form>

        <div className="mt-5 text-center text-[12.5px] text-ink-faint">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-accent-ink underline">
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}

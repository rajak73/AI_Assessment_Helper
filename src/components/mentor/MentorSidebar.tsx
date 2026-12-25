"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: "◫" },
  { href: "/sessions/new", label: "New session", icon: "✎" },
  { href: "/sessions/live", label: "Live monitor", icon: "◉" },
  { href: "/sessions/report", label: "Reports", icon: "☰" },
  { href: "/admin", label: "Admin console", icon: "⌂", adminOnly: true },
  { href: "/settings", label: "Settings", icon: "⚙" },
];

function initialsOf(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function MentorSidebar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const isAdmin =
    session?.user.role === "institution_admin" ||
    session?.user.role === "platform_admin";

  return (
    <aside className="flex w-[232px] shrink-0 flex-col gap-7 border-r border-border bg-paper-raised p-5 print:hidden">
      <div className="flex items-center gap-2.5 px-1.5">
        <div className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-lg bg-accent font-display text-base text-white">
          G
        </div>
        <div>
          <div className="font-display text-[16.5px] tracking-tight">
            Guidance OS
          </div>
          <div className="-mt-0.5 text-[11px] text-ink-faint">
            {session?.user.tenantName ?? "…"}
          </div>
        </div>
      </div>

      <nav className="flex flex-col gap-0.5">
        {NAV.filter((item) => !item.adminOnly || isAdmin).map((item) => {
          const active =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(item.href));
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13.5px] transition-colors ${
                active
                  ? "bg-accent-soft font-semibold text-accent-ink"
                  : "text-ink-soft hover:bg-border-soft hover:text-ink"
              }`}
            >
              <span className="w-4 text-center opacity-85">{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-2 border-t border-border-soft pt-4">
        <div className="flex items-center gap-2.5">
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent-soft font-display text-[13px] text-accent-ink">
            {session?.user.name ? initialsOf(session.user.name) : "…"}
          </div>
          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold">
              {session?.user.name ?? "Loading…"}
            </div>
            <div className="truncate text-[11px] text-ink-faint capitalize">
              {session?.user.role?.replace("_", " ") ?? ""}
            </div>
          </div>
        </div>
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="rounded-md px-2.5 py-1.5 text-left text-[12px] font-semibold text-ink-faint hover:bg-border-soft hover:text-ink"
        >
          Sign out
        </button>
      </div>
    </aside>
  );
}

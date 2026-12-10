"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { ThemeToggle } from "./ThemeToggle";

export function Navbar() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  if (!user) return null;

  const links =
    user.role === "ADMIN"
      ? [
          { href: "/admin", label: "All requests" },
          { href: "/admin/users", label: "Users" },
        ]
      : [
          { href: "/dashboard", label: "My requests" },
          { href: "/requests/new", label: "New request" },
        ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
        <Link href={user.role === "ADMIN" ? "/admin" : "/dashboard"} className="flex items-center gap-2 font-semibold text-ink">
          <span className="grid h-7 w-7 place-items-center rounded-md bg-brand-600 text-xs text-white">SR</span>
          <span className="hidden sm:inline">Service Desk</span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`rounded-md px-3 py-1.5 text-sm ${pathname === l.href ? "bg-brand-50 font-medium text-brand-700" : "text-slate-600 hover:bg-slate-100"}`}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <ThemeToggle />
          <span className="text-sm text-slate-600">
            {user.name}
            <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-600">{user.role}</span>
          </span>
          <button onClick={logout} className="btn-secondary px-3 py-1.5">
            Log out
          </button>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle />
          <button className="btn-secondary px-3 py-1.5" aria-expanded={open} aria-label="Toggle menu" onClick={() => setOpen(!open)}>
            ☰
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-slate-200 bg-surface px-4 py-3 md:hidden">
          {links.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="block rounded-md px-2 py-2 text-sm text-slate-700 hover:bg-slate-100">
              {l.label}
            </Link>
          ))}
          <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-3">
            <span className="text-sm text-slate-600">
              {user.name} ({user.role})
            </span>
            <button onClick={logout} className="btn-secondary px-3 py-1.5">
              Log out
            </button>
          </div>
        </div>
      )}
    </header>
  );
}

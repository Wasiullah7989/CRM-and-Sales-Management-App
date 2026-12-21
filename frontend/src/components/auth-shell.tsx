"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { apiRequest, ApiError, type AuthUser } from "../lib/api";

type SessionState =
  | { status: "loading" }
  | { status: "authenticated"; user: AuthUser }
  | { status: "error"; message: string };

const navigationItems = [
  { href: "/", label: "Dashboard", icon: "dashboard" },
  { href: "/leads", label: "Leads", icon: "leads" },
  { href: "/companies", label: "Companies", icon: "companies" },
  { href: "/contacts", label: "Contacts", icon: "contacts" },
  { href: "/deals", label: "Deals", icon: "deals" },
  { href: "/tasks", label: "Tasks", icon: "tasks" },
  { href: "/team", label: "Team", icon: "team" },
] as const;

function NavigationIcon({
  name,
}: {
  name: (typeof navigationItems)[number]["icon"];
}) {
  return (
    <svg
      aria-hidden="true"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.7"
      viewBox="0 0 24 24"
    >
      {name === "dashboard" ? (
        <>
          <rect height="7" rx="1.5" width="7" x="3" y="3" />
          <rect height="7" rx="1.5" width="7" x="14" y="3" />
          <rect height="7" rx="1.5" width="7" x="3" y="14" />
          <rect height="7" rx="1.5" width="7" x="14" y="14" />
        </>
      ) : name === "leads" || name === "contacts" || name === "team" ? (
        <>
          <circle cx="9" cy="8" r="3" />
          <path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.5a3 3 0 0 1 0 5.8M17 14a5 5 0 0 1 3.5 4.8" />
        </>
      ) : name === "companies" ? (
        <>
          <path d="M4 21V5a2 2 0 0 1 2-2h8v18M14 9h6v12M2 21h20" />
          <path d="M8 7h2M8 11h2M8 15h2M17 13h1M17 17h1" />
        </>
      ) : name === "deals" ? (
        <>
          <path d="M4 8.5h16v11H4zM8 8.5V6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2.5M4 12h16M10 12v2h4v-2" />
        </>
      ) : (
        <>
          <path d="m5 12 4 4L19 6" />
          <path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9" />
        </>
      )}
    </svg>
  );
}

function NavigationItem({
  href,
  label,
  icon,
  isActive,
}: {
  href: string;
  label: string;
  icon: (typeof navigationItems)[number]["icon"];
  isActive: boolean;
}) {
  return (
    <Link
      aria-current={isActive ? "page" : undefined}
      className={`group flex shrink-0 items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive ? "bg-orange-50 text-orange-700 shadow-sm shadow-orange-100" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"}`}
      href={href}
    >
      <span
        className={`grid h-8 w-8 place-items-center rounded-lg transition ${isActive ? "bg-white text-orange-600" : "text-slate-400 group-hover:text-slate-700"}`}
      >
        <NavigationIcon name={icon} />
      </span>
      {label}
    </Link>
  );
}

export function AuthShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLoginPage = pathname === "/login";
  const [session, setSession] = useState<SessionState>({ status: "loading" });
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (isLoginPage) {
      return;
    }

    let active = true;

    apiRequest<AuthUser>("/auth/me")
      .then((user) => {
        if (active) {
          setSession({ status: "authenticated", user });
        }
      })
      .catch((error: unknown) => {
        if (!active) {
          return;
        }
        if (error instanceof ApiError && error.status === 401) {
          router.replace("/login");
          return;
        }
        const message =
          error instanceof ApiError && error.status === 404
            ? "The auth API returned 404. Check that NEXT_PUBLIC_API_URL points to the backend, not the Next.js app."
            : error instanceof TypeError
              ? "Could not connect to the auth API. Start the backend and check NEXT_PUBLIC_API_URL."
              : error instanceof Error
                ? error.message
                : "Unable to verify your session.";
        setSession({
          status: "error",
          message,
        });
      });

    return () => {
      active = false;
    };
  }, [isLoginPage, retryCount, router]);

  if (isLoginPage) {
    return children;
  }
  const user = session.status === "authenticated" ? session.user : null;

  const logout = async () => {
    try {
      await apiRequest<void>("/auth/logout", { method: "POST" });
      router.replace("/login");
    } catch (error) {
      setSession({
        status: "error",
        message: error instanceof Error ? error.message : "Unable to log out.",
      });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 md:flex">
      <aside className="flex w-full flex-col border-b border-slate-200 bg-white px-4 py-3 md:min-h-screen md:w-64 md:border-b-0 md:border-r md:p-6">
        <div className="flex items-center justify-between gap-3">
          <Link className="flex items-center gap-3" href="/">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-orange-500 text-white shadow-sm shadow-orange-200">
              <svg
                aria-hidden="true"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                viewBox="0 0 24 24"
              >
                <path d="M4 18V6l8 7 8-7v12M4 18l8-7 8 7" />
              </svg>
            </span>
            <span>
              <span className="block text-base font-bold tracking-tight text-slate-950">
                CRM Sales
              </span>
              <span className="mt-0.5 block text-[11px] font-medium text-slate-400">
                Management workspace
              </span>
            </span>
          </Link>
          {user ? (
            <div className="flex items-center gap-2 md:hidden">
              <span
                aria-label={`${user.firstName} ${user.lastName}`}
                className="grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-700"
              >
                {user.firstName.charAt(0)}
                {user.lastName.charAt(0)}
              </span>
              <button
                className="rounded-lg px-2 py-2 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                onClick={logout}
                type="button"
              >
                Log out
              </button>
            </div>
          ) : null}
        </div>
        <nav aria-label="Main navigation" className="mt-3 flex-1 md:mt-9">
          <p className="mb-3 hidden px-3 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400 md:block">
            Workspace
          </p>
          <div className="flex gap-1 overflow-x-auto pb-1 md:block md:space-y-1 md:overflow-visible md:pb-0">
            {navigationItems
              .filter((item) => item.href !== "/team" || user?.role === "ADMIN")
              .map((item) => (
                <NavigationItem
                  href={item.href}
                  icon={item.icon}
                  isActive={
                    item.href === "/"
                      ? pathname === "/"
                      : pathname.startsWith(item.href)
                  }
                  key={item.href}
                  label={item.label}
                />
              ))}
          </div>
        </nav>
        {user ? (
          <div className="mt-5 hidden border-t border-slate-200 pt-4 md:block">
            <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-200 text-sm font-semibold text-slate-700">
                {user.firstName.charAt(0)}
                {user.lastName.charAt(0)}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-slate-900">
                  {user.firstName} {user.lastName}
                </span>
                <span className="mt-0.5 block truncate text-xs text-slate-500">
                  {user.email}
                </span>
              </span>
            </div>
            <button
              className="mt-3 rounded-lg px-3 py-2 text-sm font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              onClick={logout}
              type="button"
            >
              Log out
            </button>
          </div>
        ) : (
          <p className="mt-5 border-t border-slate-200 pt-4 text-xs text-slate-500">
            {session.status === "loading"
              ? "Checking session..."
              : "Session unavailable"}
          </p>
        )}
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-6 md:p-10">
        {session.status === "error" && (
          <div
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3"
            role="alert"
          >
            <p className="text-sm text-red-700">{session.message}</p>
            <button
              className="text-sm font-semibold text-red-800 underline"
              onClick={() => {
                setSession({ status: "loading" });
                setRetryCount((count) => count + 1);
              }}
              type="button"
            >
              Retry
            </button>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}

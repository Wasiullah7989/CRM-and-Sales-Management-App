"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { apiRequest, ApiError, type AuthUser } from "../lib/api";

type SessionState =
  | { status: "loading" }
  | { status: "authenticated"; user: AuthUser }
  | { status: "error"; message: string };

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
      <aside className="flex w-full flex-col border-b border-slate-200 bg-white p-5 md:min-h-screen md:w-64 md:border-b-0 md:border-r">
        <Link
          className="text-lg font-semibold tracking-tight text-slate-950"
          href="/"
        >
          CRM Sales
        </Link>
        <nav aria-label="Main navigation" className="mt-8 flex-1 space-y-2">
          <Link
            aria-current={pathname === "/" ? "page" : undefined}
            className={`block rounded-md px-3 py-2 text-sm font-medium ${pathname === "/" ? "bg-slate-100 text-slate-900" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"}`}
            href="/"
          >
            Dashboard
          </Link>
          <Link
            aria-current={pathname.startsWith("/leads") ? "page" : undefined}
            className={`block rounded-md px-3 py-2 text-sm font-medium ${pathname.startsWith("/leads") ? "bg-slate-100 text-slate-900" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"}`}
            href="/leads"
          >
            Leads
          </Link>
          <Link
            aria-current={
              pathname.startsWith("/companies") ? "page" : undefined
            }
            className={`block rounded-md px-3 py-2 text-sm font-medium ${pathname.startsWith("/companies") ? "bg-slate-100 text-slate-900" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"}`}
            href="/companies"
          >
            Companies
          </Link>
          <Link
            aria-current={pathname.startsWith("/contacts") ? "page" : undefined}
            className={`block rounded-md px-3 py-2 text-sm font-medium ${pathname.startsWith("/contacts") ? "bg-slate-100 text-slate-900" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"}`}
            href="/contacts"
          >
            Contacts
          </Link>
          <Link
            aria-current={pathname.startsWith("/deals") ? "page" : undefined}
            className={`block rounded-md px-3 py-2 text-sm font-medium ${pathname.startsWith("/deals") ? "bg-slate-100 text-slate-900" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"}`}
            href="/deals"
          >
            Deals
          </Link>
          <Link
            aria-current={pathname.startsWith("/tasks") ? "page" : undefined}
            className={`block rounded-md px-3 py-2 text-sm font-medium ${pathname.startsWith("/tasks") ? "bg-slate-100 text-slate-900" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950"}`}
            href="/tasks"
          >
            Tasks
          </Link>
          {user?.role === "ADMIN" && (
            <section aria-label="Admin menu" className="pt-5">
              <p className="px-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Admin
              </p>
              <p
                aria-disabled="true"
                className="mt-2 rounded-md px-3 py-2 text-sm text-slate-500"
              >
                User administration
              </p>
            </section>
          )}
        </nav>
        {user ? (
          <div className="mt-5 border-t border-slate-200 pt-4">
            <p className="text-sm font-medium text-slate-900">
              {user.firstName} {user.lastName}
            </p>
            <p className="mt-1 text-xs text-slate-500">{user.email}</p>
            <button
              className="mt-4 text-sm font-medium text-slate-700 hover:text-slate-950"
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
      <main className="min-w-0 flex-1 p-6 md:p-10">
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

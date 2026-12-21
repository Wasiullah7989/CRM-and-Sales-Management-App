"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { apiRequest, ApiError } from "../../lib/api";

type LoginResponse = {
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: "ADMIN" | "SALES_REP";
    isActive: boolean;
  };
};

const demoAccounts = [
  {
    label: "Administrator",
    email: "admin@example.com",
    password: "admin",
    description: "Full workspace access",
  },
  {
    label: "Sales representative",
    email: "user@example.com",
    password: "user",
    description: "Explore the sales workspace",
  },
] as const;

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      await apiRequest<LoginResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      router.replace("/");
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof ApiError && requestError.status === 401
          ? "Email or password is incorrect."
          : requestError instanceof Error
            ? requestError.message
            : "Unable to sign in.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 p-3 sm:p-6 lg:p-0">
      <div className="mx-auto grid min-h-[calc(100vh-1.5rem)] max-w-7xl overflow-hidden rounded-3xl bg-white shadow-2xl shadow-slate-300/50 sm:min-h-[calc(100vh-3rem)] lg:min-h-screen lg:grid-cols-2 lg:rounded-none">
        <section className="relative hidden flex-col justify-between overflow-hidden bg-slate-950 p-10 text-white lg:flex xl:p-14">
          <div
            aria-hidden="true"
            className="absolute -right-36 -top-32 h-96 w-96 rounded-full bg-orange-500/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="absolute -bottom-48 -left-36 h-96 w-96 rounded-full bg-blue-500/10 blur-3xl"
          />
          <div className="relative">
            <Link className="inline-flex items-center gap-3" href="/">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-orange-500 shadow-lg shadow-orange-950/30">
                <svg
                  aria-hidden="true"
                  className="h-6 w-6"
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
                <span className="block text-lg font-bold tracking-tight">
                  CRM Sales
                </span>
                <span className="block text-xs text-slate-400">
                  Management workspace
                </span>
              </span>
            </Link>
          </div>

          <div className="relative my-16 max-w-xl">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold tracking-wide text-orange-200">
              <span className="h-1.5 w-1.5 rounded-full bg-orange-400" />
              CUSTOMER RELATIONSHIPS, IN FOCUS
            </p>
            <h1 className="text-4xl font-semibold leading-tight tracking-tight xl:text-5xl">
              Every opportunity, moving forward.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-slate-300">
              Keep your team aligned, understand your pipeline, and make every
              customer conversation count.
            </p>

            <div className="mt-10 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-orange-400/15 text-orange-300">
                  <svg
                    aria-hidden="true"
                    className="h-5 w-5"
                    fill="none"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.8"
                    viewBox="0 0 24 24"
                  >
                    <path d="M3 3v18h18M7 14l4-4 4 3 6-7" />
                  </svg>
                </span>
                <p className="mt-4 text-sm font-semibold">A clearer pipeline</p>
                <p className="mt-1 text-xs leading-5 text-slate-400">
                  See progress and priorities at a glance.
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-400/15 text-blue-300">
                  <svg
                    aria-hidden="true"
                    className="h-5 w-5"
                    fill="none"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="1.8"
                    viewBox="0 0 24 24"
                  >
                    <circle cx="9" cy="8" r="3" />
                    <path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.5a3 3 0 0 1 0 5.8M17 14a5 5 0 0 1 3.5 4.8" />
                  </svg>
                </span>
                <p className="mt-4 text-sm font-semibold">One connected team</p>
                <p className="mt-1 text-xs leading-5 text-slate-400">
                  Keep leads, deals, and follow-ups together.
                </p>
              </div>
            </div>
          </div>

          <p className="relative text-xs text-slate-500">
            A focused workspace for thoughtful, consistent selling.
          </p>
        </section>

        <section className="flex items-center justify-center px-5 py-10 sm:px-10 lg:px-12 xl:px-20">
          <div className="w-full max-w-md">
            <div className="mb-8 inline-flex items-center gap-3 lg:hidden">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-orange-500 text-white">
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
                <span className="block text-base font-bold text-slate-950">
                  CRM Sales
                </span>
                <span className="block text-xs text-slate-500">
                  Management workspace
                </span>
              </span>
            </div>

            <div className="mb-7">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-600">
                Welcome back
              </p>
              <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
                Sign in to your account
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                Enter your details to continue to your sales workspace.
              </p>
            </div>

            <form
              className="space-y-5"
              onSubmit={handleSubmit}
              aria-label="Sign in"
            >
              <div>
                <label
                  className="mb-2 block text-sm font-medium text-slate-700"
                  htmlFor="email"
                >
                  Email address
                </label>
                <input
                  autoComplete="username"
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-950 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
                  id="email"
                  name="email"
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@company.com"
                  required
                  type="email"
                  value={email}
                />
              </div>
              <div>
                <label
                  className="mb-2 block text-sm font-medium text-slate-700"
                  htmlFor="password"
                >
                  Password
                </label>
                <input
                  autoComplete="current-password"
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-950 shadow-sm outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-orange-400 focus:ring-4 focus:ring-orange-100"
                  id="password"
                  name="password"
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  required
                  type="password"
                  value={password}
                />
              </div>

              {error && (
                <p
                  className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                  role="alert"
                >
                  {error}
                </p>
              )}

              <button
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-slate-900/10 transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200 disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isSubmitting}
                type="submit"
              >
                {isSubmitting ? (
                  <>
                    <svg
                      aria-hidden="true"
                      className="h-4 w-4 animate-spin"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        d="M4 12a8 8 0 0 1 8-8"
                        fill="currentColor"
                      />
                    </svg>
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign in
                    <svg
                      aria-hidden="true"
                      className="h-4 w-4"
                      fill="none"
                      stroke="currentColor"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="1.8"
                      viewBox="0 0 24 24"
                    >
                      <path d="M5 12h14m-6-6 6 6-6 6" />
                    </svg>
                  </>
                )}
              </button>
            </form>

            <section
              aria-labelledby="demo-access-heading"
              className="mt-7 rounded-2xl border border-orange-100 bg-orange-50/70 p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3
                    className="text-sm font-semibold text-slate-900"
                    id="demo-access-heading"
                  >
                    Try the demo
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-slate-600">
                    Choose an account to fill the sign-in form.
                  </p>
                </div>
                <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-orange-700 ring-1 ring-orange-200">
                  Demo only
                </span>
              </div>

              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {demoAccounts.map((account) => (
                  <button
                    className="rounded-xl border border-orange-100 bg-white p-3 text-left transition hover:border-orange-300 hover:shadow-sm focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-orange-200"
                    key={account.email}
                    onClick={() => {
                      setEmail(account.email);
                      setPassword(account.password);
                      setError("");
                    }}
                    type="button"
                  >
                    <span className="block text-xs font-semibold text-slate-800">
                      {account.label}
                    </span>
                    <span className="mt-2 block break-all font-mono text-[11px] text-slate-600">
                      {account.email}
                    </span>
                    <span className="mt-1 block font-mono text-[11px] text-slate-600">
                      Password: {account.password}
                    </span>
                    <span className="mt-2 block text-[10px] text-slate-500">
                      {account.description}
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-3 text-[11px] leading-5 text-slate-500">
                Demo credentials are for local testing only. Never use them in
                production.
              </p>
            </section>

            <p className="mt-6 text-center text-xs text-slate-400">
              Protected workspace access
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}

"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  getDashboard,
  type DashboardData,
  type DashboardDateRange,
} from "../../lib/dashboard";
import { leadStatuses } from "../../lib/leads";
import { DealStageChart, LeadStatusChart } from "./dashboard-charts";

const fieldClass =
  "rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-orange-400 focus:ring-4 focus:ring-orange-100";

function getLastDaysRange(days: number): DashboardDateRange {
  const to = new Date();
  to.setUTCHours(0, 0, 0, 0);
  const from = new Date(to);
  from.setUTCDate(from.getUTCDate() - days + 1);
  return {
    from: from.toISOString().slice(0, 10),
    to: to.toISOString().slice(0, 10),
  };
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

function MetricCard({
  label,
  value,
  detail,
  icon,
  tone,
}: {
  label: string;
  value: string;
  detail?: string;
  icon: "leads" | "deals" | "pipeline" | "won" | "tasks" | "overdue";
  tone: "orange" | "blue" | "violet" | "green" | "amber" | "rose";
}) {
  const toneClass = {
    orange: "bg-orange-50 text-orange-600 ring-orange-100",
    blue: "bg-sky-50 text-sky-600 ring-sky-100",
    violet: "bg-violet-50 text-violet-600 ring-violet-100",
    green: "bg-emerald-50 text-emerald-600 ring-emerald-100",
    amber: "bg-amber-50 text-amber-600 ring-amber-100",
    rose: "bg-rose-50 text-rose-600 ring-rose-100",
  }[tone];

  return (
    <article className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-sm font-medium text-slate-500">{label}</h2>
          <p className="mt-3 truncate text-3xl font-semibold tracking-tight text-slate-950">
            {value}
          </p>
        </div>
        <span
          className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ring-1 ring-inset ${toneClass}`}
        >
          <MetricIcon kind={icon} />
        </span>
      </div>
      {detail ? (
        <p className="mt-4 border-t border-slate-100 pt-3 text-xs leading-5 text-slate-500">
          {detail}
        </p>
      ) : null}
    </article>
  );
}

function MetricIcon({
  kind,
}: {
  kind: "leads" | "deals" | "pipeline" | "won" | "tasks" | "overdue";
}) {
  return (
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
      {kind === "leads" ? (
        <>
          <circle cx="9" cy="8" r="3" />
          <path d="M3.5 19a5.5 5.5 0 0 1 11 0M16 5.5a3 3 0 0 1 0 5.8M17 14a5 5 0 0 1 3.5 4.8" />
        </>
      ) : kind === "deals" ? (
        <>
          <path d="M4 8.5h16v11H4zM8 8.5V6a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2.5M4 12h16M10 12v2h4v-2" />
        </>
      ) : kind === "pipeline" ? (
        <>
          <path d="M4 19V9m5 10V5m5 14v-7m5 7V3M2.5 19.5h19" />
        </>
      ) : kind === "won" ? (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="m8 12 2.5 2.5L16.5 9" />
        </>
      ) : kind === "tasks" ? (
        <>
          <path d="M8 5h11M8 12h11M8 19h11M3.5 5h.01M3.5 12h.01M3.5 19h.01" />
        </>
      ) : (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2M12 3v1M21 12h-1" />
        </>
      )}
    </svg>
  );
}

export function Dashboard() {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [range, setRange] = useState<DashboardDateRange | null>(null);
  const [preset, setPreset] = useState<"last7" | "last30" | "custom">("last30");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getDashboard(range ?? undefined)
      .then((result) => {
        if (!active) return;
        setDashboard(result);
        if (!range) {
          setFrom(result.dateRange.from);
          setTo(result.dateRange.to);
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load dashboard metrics.",
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [range]);

  function choosePreset(value: "last7" | "last30") {
    const nextRange = getLastDaysRange(value === "last7" ? 7 : 30);
    setPreset(value);
    setFrom(nextRange.from);
    setTo(nextRange.to);
    setIsLoading(true);
    setError("");
    setRange(nextRange);
  }

  function updateCustomDate(nextFrom: string, nextTo: string) {
    setFrom(nextFrom);
    setTo(nextTo);
    setPreset("custom");
    if (!nextFrom || !nextTo) {
      return;
    }
    if (nextFrom > nextTo) {
      setError("The start date must be on or before the end date.");
      return;
    }
    setIsLoading(true);
    setError("");
    setRange({ from: nextFrom, to: nextTo });
  }

  function applyCustomRange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!from || !to) {
      setError("Choose both a start date and an end date.");
      return;
    }
    if (from > to) {
      setError("The start date must be on or before the end date.");
      return;
    }
    setPreset("custom");
    setIsLoading(true);
    setError("");
    setRange({ from, to });
  }

  const leadStatusEntries = leadStatuses.map((status) => ({
    status,
    count: dashboard?.leads.inRange.byStatus[status] ?? 0,
  }));

  return (
    <section className="mx-auto max-w-[1440px] space-y-6 pb-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-orange-600">
            Sales intelligence
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
            Overview
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-500">
            Your sales performance and pipeline, all in one place.
          </p>
        </div>
        <div
          aria-live="polite"
          className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 shadow-sm"
        >
          <span
            aria-hidden="true"
            className={`h-2 w-2 rounded-full ${isLoading ? "animate-pulse bg-amber-400" : "bg-emerald-500"}`}
          />
          {isLoading ? "Refreshing CRM data" : "Live CRM data"}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Report period
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Charts show records created in this period; won value uses the win
              date. Other totals are current.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              aria-pressed={preset === "last7"}
              className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${preset === "last7" ? "bg-orange-500 text-white shadow-sm shadow-orange-200" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}
              onClick={() => choosePreset("last7")}
              type="button"
            >
              Last 7 days
            </button>
            <button
              aria-pressed={preset === "last30"}
              className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${preset === "last30" ? "bg-orange-500 text-white shadow-sm shadow-orange-200" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}
              onClick={() => choosePreset("last30")}
              type="button"
            >
              Last 30 days
            </button>
          </div>
        </div>
        <form
          className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4"
          onSubmit={applyCustomRange}
        >
          <label className="text-xs font-semibold text-slate-500">
            From
            <input
              className={`${fieldClass} mt-1 block`}
              onChange={(event) => updateCustomDate(event.target.value, to)}
              type="date"
              value={from}
            />
          </label>
          <label className="text-xs font-semibold text-slate-500">
            To
            <input
              className={`${fieldClass} mt-1 block`}
              onChange={(event) => updateCustomDate(from, event.target.value)}
              type="date"
              value={to}
            />
          </label>
          <button
            className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-700 focus:outline-none focus:ring-4 focus:ring-slate-200"
            type="submit"
          >
            Apply custom range
          </button>
          {dashboard ? (
            <p className="ml-auto text-xs text-slate-500">
              Showing {dashboard.dateRange.from} – {dashboard.dateRange.to}
            </p>
          ) : null}
        </form>
      </div>

      {error ? (
        <p
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      <div
        aria-busy={isLoading}
        className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-3 ${isLoading ? "opacity-70" : "opacity-100"} transition-opacity`}
      >
        <MetricCard
          detail="Across all lead statuses"
          icon="leads"
          label="Total leads"
          tone="orange"
          value={String(dashboard?.leads.total ?? "—")}
        />
        <MetricCard
          detail="Excludes won and lost deals"
          icon="deals"
          label="Open deals"
          tone="blue"
          value={String(dashboard?.deals.openCount ?? "—")}
        />
        <MetricCard
          detail="Current value of open opportunities"
          icon="pipeline"
          label="Open pipeline value"
          tone="violet"
          value={
            dashboard ? formatCurrency(dashboard.deals.openPipelineValue) : "—"
          }
        />
        <MetricCard
          detail={
            dashboard
              ? `Won between ${dashboard.dateRange.from} and ${dashboard.dateRange.to}`
              : "Selected date range"
          }
          icon="won"
          label="Won deal value"
          tone="green"
          value={
            dashboard ? formatCurrency(dashboard.deals.wonValueInRange) : "—"
          }
        />
        <MetricCard
          detail="Tasks not yet completed"
          icon="tasks"
          label="Pending tasks"
          tone="amber"
          value={String(dashboard?.tasks.pendingCount ?? "—")}
        />
        <MetricCard
          detail="Pending tasks past their due date"
          icon="overdue"
          label="Overdue tasks"
          tone="rose"
          value={String(dashboard?.tasks.overdueCount ?? "—")}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-6 flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-orange-600">
                Lead health
              </p>
              <h2 className="mt-1 text-lg font-semibold text-slate-950">
                Leads by status
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Current status of leads created in this period.
              </p>
            </div>
            <span className="rounded-full bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-500">
              Created in period
            </span>
          </div>
          {dashboard ? (
            <div aria-busy={isLoading}>
              <LeadStatusChart
                entries={leadStatusEntries}
                total={dashboard.leads.inRange.total}
              />
            </div>
          ) : (
            <div
              aria-busy={isLoading}
              className="grid min-h-48 place-items-center rounded-xl bg-slate-50 text-sm text-slate-500"
            >
              {isLoading ? "Loading lead metrics…" : "Lead metrics unavailable"}
            </div>
          )}
        </article>

        <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-6 flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-sky-600">
                Sales pipeline
              </p>
              <h2 className="mt-1 text-lg font-semibold text-slate-950">
                Deals by stage
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Current stage of deals created in this period.
              </p>
            </div>
            <span className="rounded-full bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-500">
              Created in period
            </span>
          </div>
          {dashboard ? (
            <div aria-busy={isLoading}>
              <DealStageChart entries={dashboard.deals.inRange.byStage} />
            </div>
          ) : (
            <div
              aria-busy={isLoading}
              className="grid min-h-48 place-items-center rounded-xl bg-slate-50 text-sm text-slate-500"
            >
              {isLoading ? "Loading deal metrics…" : "Deal metrics unavailable"}
            </div>
          )}
        </article>
      </div>

      {dashboard?.perRep ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-100 px-5 py-5 sm:px-6">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-violet-600">
                Team performance
              </p>
              <h2 className="mt-1 text-lg font-semibold text-slate-950">
                Sales representative summary
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Current ownership totals and won value for the selected range.
              </p>
            </div>
            <span className="text-xs font-medium text-slate-500">
              {dashboard.perRep.length} representatives
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  {[
                    "Representative",
                    "Leads",
                    "Open deals",
                    "Pipeline",
                    "Won value",
                    "Pending tasks",
                    "Overdue tasks",
                  ].map((heading) => (
                    <th className="whitespace-nowrap px-4 py-3" key={heading}>
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dashboard.perRep.map((rep) => (
                  <tr
                    className="transition-colors hover:bg-slate-50/70"
                    key={rep.user.id}
                  >
                    <td className="whitespace-nowrap px-4 py-3">
                      <p className="font-medium text-slate-900">
                        {rep.user.firstName} {rep.user.lastName}
                        {!rep.user.isActive ? " (inactive)" : ""}
                      </p>
                      <p className="text-xs text-slate-500">{rep.user.email}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {rep.leads.total}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {rep.deals.openCount}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                      {formatCurrency(rep.deals.openPipelineValue)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                      {formatCurrency(rep.deals.wonValueInRange)}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {rep.tasks.pendingCount}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {rep.tasks.overdueCount}
                    </td>
                  </tr>
                ))}
                {dashboard.perRep.length === 0 ? (
                  <tr>
                    <td
                      className="px-5 py-8 text-center text-slate-500"
                      colSpan={7}
                    >
                      No sales representatives found.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </section>
  );
}

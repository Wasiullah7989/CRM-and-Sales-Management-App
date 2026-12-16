"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  getDashboard,
  type DashboardData,
  type DashboardDateRange,
} from "../../lib/dashboard";
import { leadStatuses, type LeadStatus } from "../../lib/leads";

const fieldClass =
  "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200";

const statusNames: Record<LeadStatus, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  QUALIFIED: "Qualified",
  CONVERTED: "Converted",
  LOST: "Lost",
};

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
}: {
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-medium text-slate-500">{label}</h2>
      <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-950">
        {value}
      </p>
      {detail ? <p className="mt-2 text-xs text-slate-500">{detail}</p> : null}
    </article>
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

  const totalLeads = dashboard?.leads.total ?? 0;
  const leadStatusEntries = leadStatuses.map((status) => ({
    status,
    count: dashboard?.leads.byStatus[status] ?? 0,
  }));

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">CRM workspace</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
            Dashboard
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Current sales activity and pipeline performance.
          </p>
        </div>
        <p aria-live="polite" className="text-sm text-slate-500">
          {isLoading
            ? "Updating metrics..."
            : dashboard
              ? `Won value: ${dashboard.dateRange.from} to ${dashboard.dateRange.to}`
              : ""}
        </p>
      </div>

      <div className="mt-6 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-1 text-sm font-medium text-slate-700">
            Won value date range
          </span>
          <button
            aria-pressed={preset === "last7"}
            className={`rounded-md px-3 py-2 text-sm font-medium ${preset === "last7" ? "bg-slate-900 text-white" : "border border-slate-300 text-slate-700 hover:bg-slate-50"}`}
            onClick={() => choosePreset("last7")}
            type="button"
          >
            Last 7 days
          </button>
          <button
            aria-pressed={preset === "last30"}
            className={`rounded-md px-3 py-2 text-sm font-medium ${preset === "last30" ? "bg-slate-900 text-white" : "border border-slate-300 text-slate-700 hover:bg-slate-50"}`}
            onClick={() => choosePreset("last30")}
            type="button"
          >
            Last 30 days
          </button>
        </div>
        <form
          className="mt-4 flex flex-wrap items-end gap-3"
          onSubmit={applyCustomRange}
        >
          <label className="text-sm font-medium text-slate-700">
            From
            <input
              className={`${fieldClass} mt-1 block`}
              onChange={(event) => {
                setFrom(event.target.value);
                setPreset("custom");
              }}
              type="date"
              value={from}
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            To
            <input
              className={`${fieldClass} mt-1 block`}
              onChange={(event) => {
                setTo(event.target.value);
                setPreset("custom");
              }}
              type="date"
              value={to}
            />
          </label>
          <button
            className="rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
            type="submit"
          >
            Apply range
          </button>
          <p className="text-xs text-slate-500">
            The date range applies to won deal value. Other counts show current
            totals.
          </p>
        </form>
      </div>

      {error ? (
        <p
          className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      <div
        aria-busy={isLoading}
        className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
      >
        <MetricCard
          label="Total leads"
          value={String(dashboard?.leads.total ?? "—")}
        />
        <MetricCard
          label="Open deals"
          value={String(dashboard?.deals.openCount ?? "—")}
          detail="Excludes won and lost deals"
        />
        <MetricCard
          label="Open pipeline value"
          value={
            dashboard ? formatCurrency(dashboard.deals.openPipelineValue) : "—"
          }
        />
        <MetricCard
          label="Won deal value"
          value={
            dashboard ? formatCurrency(dashboard.deals.wonValueInRange) : "—"
          }
          detail={
            dashboard
              ? `${dashboard.dateRange.from} to ${dashboard.dateRange.to}`
              : "Selected date range"
          }
        />
        <MetricCard
          label="Pending tasks"
          value={String(dashboard?.tasks.pendingCount ?? "—")}
        />
        <MetricCard
          label="Overdue tasks"
          value={String(dashboard?.tasks.overdueCount ?? "—")}
          detail="Pending tasks past due"
        />
      </div>

      <div className="mt-5 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-950">
            Leads by status
          </h2>
          <p className="text-sm text-slate-500">{totalLeads} active leads</p>
        </div>
        <div className="mt-5 space-y-4">
          {leadStatusEntries.map(({ status, count }) => {
            const percent = totalLeads
              ? Math.round((count / totalLeads) * 100)
              : 0;
            return (
              <div key={status}>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium text-slate-700">
                    {statusNames[status]}
                  </span>
                  <span className="text-slate-500">
                    {count} ({percent}%)
                  </span>
                </div>
                <div
                  aria-label={`${statusNames[status]} leads`}
                  aria-valuemax={totalLeads || 1}
                  aria-valuemin={0}
                  aria-valuenow={count}
                  className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"
                  role="progressbar"
                >
                  <div
                    className="h-full rounded-full bg-slate-700"
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {dashboard?.perRep ? (
        <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-lg font-semibold text-slate-950">
              Sales representative summary
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Current ownership totals and won value for the selected range.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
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
                  <tr key={rep.user.id}>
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

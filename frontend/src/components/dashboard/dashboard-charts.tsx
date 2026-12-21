import type { DealStage } from "../../lib/deals";
import { dealStages } from "../../lib/deals";
import type { LeadStatus } from "../../lib/leads";

const leadStatusLabels: Record<LeadStatus, string> = {
  NEW: "New",
  CONTACTED: "Contacted",
  QUALIFIED: "Qualified",
  CONVERTED: "Converted",
  LOST: "Lost",
};

const leadStatusColors: Record<LeadStatus, string> = {
  NEW: "#f97316",
  CONTACTED: "#0ea5e9",
  QUALIFIED: "#8b5cf6",
  CONVERTED: "#10b981",
  LOST: "#f43f5e",
};

const dealStageLabels: Record<DealStage, string> = {
  NEW_OPPORTUNITY: "New",
  IN_DISCUSSION: "Discussion",
  PROPOSAL: "Proposal",
  NEGOTIATION: "Negotiation",
  WON: "Won",
  LOST: "Lost",
};

const dealStageColors: Record<DealStage, string> = {
  NEW_OPPORTUNITY: "#0ea5e9",
  IN_DISCUSSION: "#6366f1",
  PROPOSAL: "#f59e0b",
  NEGOTIATION: "#8b5cf6",
  WON: "#10b981",
  LOST: "#f43f5e",
};

function formatCompactCurrency(value: number) {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

export function LeadStatusChart({
  entries,
  total,
}: {
  entries: Array<{ status: LeadStatus; count: number }>;
  total: number;
}) {
  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  if (total === 0) {
    return (
      <div className="grid min-h-48 place-items-center rounded-xl bg-slate-50 px-5 text-center">
        <div>
          <p className="font-semibold text-slate-700">
            No leads in this period
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Try a wider date range to see lead status.
          </p>
        </div>
      </div>
    );
  }

  const segments = entries.reduce<
    Array<{
      status: LeadStatus;
      count: number;
      offset: number;
      length: number;
    }>
  >((result, entry) => {
    const previous = result[result.length - 1];
    const length = total ? (entry.count / total) * circumference : 0;
    return [
      ...result,
      {
        ...entry,
        offset: previous ? previous.offset + previous.length : 0,
        length,
      },
    ];
  }, []);

  return (
    <div className="grid items-center gap-6 sm:grid-cols-[180px_1fr]">
      <div className="relative mx-auto h-48 w-48">
        <svg
          aria-label={`Lead status breakdown: ${total} total leads`}
          className="h-full w-full -rotate-90"
          role="img"
          viewBox="0 0 120 120"
        >
          <circle
            cx="60"
            cy="60"
            fill="none"
            r={radius}
            stroke="#e2e8f0"
            strokeWidth="14"
          />
          {segments.map(({ status, count, offset, length }) => {
            return (
              <circle
                cx="60"
                cy="60"
                fill="none"
                key={status}
                r={radius}
                stroke={leadStatusColors[status]}
                strokeDasharray={`${length} ${circumference - length}`}
                strokeDashoffset={-offset}
                strokeWidth="14"
              >
                <title>
                  {leadStatusLabels[status]}: {count} leads
                </title>
              </circle>
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-semibold tracking-tight text-slate-950">
            {total.toLocaleString()}
          </span>
          <span className="mt-1 text-xs font-medium uppercase tracking-wide text-slate-500">
            In period
          </span>
        </div>
      </div>
      <ul className="space-y-3">
        {entries.map(({ status, count }) => {
          const percent = total ? Math.round((count / total) * 100) : 0;
          return (
            <li
              className="flex items-center justify-between gap-3 text-sm"
              key={status}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: leadStatusColors[status] }}
                />
                <span className="truncate font-medium text-slate-700">
                  {leadStatusLabels[status]}
                </span>
              </span>
              <span className="shrink-0 tabular-nums text-slate-500">
                {count.toLocaleString()}{" "}
                <span className="text-slate-400">({percent}%)</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function DealStageChart({
  entries,
}: {
  entries: Array<{ stage: DealStage; count: number; value: number }>;
}) {
  const metrics = new Map(entries.map((entry) => [entry.stage, entry]));
  const maxCount = Math.max(0, ...entries.map((entry) => entry.count));
  const totalCount = entries.reduce((total, entry) => total + entry.count, 0);
  const totalValue = entries.reduce((total, entry) => total + entry.value, 0);

  if (totalCount === 0) {
    return (
      <div className="grid min-h-48 place-items-center rounded-xl bg-slate-50 px-5 text-center">
        <div>
          <p className="font-semibold text-slate-700">
            No deals in this period
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Try a wider date range to see deals by stage.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-slate-50 px-4 py-3">
          <p className="text-xs font-medium text-slate-500">Deals in period</p>
          <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900">
            {totalCount.toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl bg-slate-50 px-4 py-3">
          <p className="text-xs font-medium text-slate-500">Total deal value</p>
          <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900">
            {formatCompactCurrency(totalValue)}
          </p>
        </div>
      </div>
      <div
        aria-label="Deal counts by stage for deals created in the selected period"
        className="grid grid-cols-3 gap-3 sm:grid-cols-6"
        role="img"
      >
        {dealStages.map((stage) => {
          const metric = metrics.get(stage) ?? { count: 0, value: 0 };
          const barHeight = maxCount
            ? Math.max(Math.round((metric.count / maxCount) * 128), 5)
            : 5;
          return (
            <div
              aria-label={`${dealStageLabels[stage]}: ${metric.count} deals, ${formatCompactCurrency(metric.value)}`}
              className="flex min-w-0 flex-col items-center"
              key={stage}
              title={`${dealStageLabels[stage]}: ${metric.count} deals · ${formatCompactCurrency(metric.value)}`}
            >
              <span className="mb-2 text-sm font-semibold tabular-nums text-slate-700">
                {metric.count}
              </span>
              <div className="flex h-36 w-full items-end justify-center rounded-t-lg bg-slate-50">
                <div
                  className="w-2/3 max-w-10 rounded-t-md transition-[height] duration-500"
                  style={{
                    height: `${barHeight}px`,
                    backgroundColor: dealStageColors[stage],
                    opacity: metric.count ? 1 : 0.22,
                  }}
                />
              </div>
              <span className="mt-3 text-center text-xs font-semibold text-slate-700">
                {dealStageLabels[stage]}
              </span>
              <span className="mt-1 text-center text-[11px] tabular-nums text-slate-500">
                {formatCompactCurrency(metric.value)}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
        <span>Bar height = deal count</span>
        <span>Value below = combined stage value</span>
      </div>
    </div>
  );
}

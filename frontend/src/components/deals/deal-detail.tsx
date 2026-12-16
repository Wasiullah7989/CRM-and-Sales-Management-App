"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ActivityPanel } from "../activities/activity-panel";
import { TaskPanel } from "../tasks/task-panel";
import {
  archiveDeal,
  changeDealStage,
  dealStages,
  getDeal,
  type Deal,
  type DealStage,
} from "../../lib/deals";

const forwardStages: DealStage[] = [
  "NEW_OPPORTUNITY",
  "IN_DISCUSSION",
  "PROPOSAL",
  "NEGOTIATION",
  "WON",
  "LOST",
];

function display(value: string) {
  return value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatCurrency(value: string | number) {
  return Number(value).toLocaleString(undefined, {
    style: "currency",
    currency: "USD",
  });
}

function nextStages(stage: DealStage): DealStage[] {
  if (stage === "WON" || stage === "LOST") return [stage];
  const index = forwardStages.indexOf(stage);
  return forwardStages.filter(
    (candidate) =>
      candidate === "LOST" ||
      candidate === "WON" ||
      forwardStages.indexOf(candidate) >= index,
  );
}

export function DealDetail({ dealId }: { dealId: string }) {
  const router = useRouter();
  const [deal, setDeal] = useState<Deal | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingStage, setIsSavingStage] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getDeal(dealId)
      .then((record) => {
        if (active) setDeal(record);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load deal.",
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dealId]);

  async function handleStageChange(stage: DealStage) {
    if (!deal || stage === deal.stage) return;
    setError("");
    setIsSavingStage(true);
    try {
      setDeal(await changeDealStage(deal.id, stage));
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to change deal stage.",
      );
    } finally {
      setIsSavingStage(false);
    }
  }

  async function handleArchive() {
    if (!deal || !window.confirm(`Archive "${deal.title}"?`)) return;
    setError("");
    setIsArchiving(true);
    try {
      await archiveDeal(deal.id);
      router.push("/deals");
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to archive deal.",
      );
      setIsArchiving(false);
    }
  }

  if (isLoading) {
    return <p className="text-sm text-slate-600">Loading deal...</p>;
  }
  if (!deal) {
    return (
      <section>
        <p
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {error || "Deal not found."}
        </p>
        <Link className="mt-4 inline-block text-sm underline" href="/deals">
          Back to deals
        </Link>
      </section>
    );
  }

  return (
    <section>
      <Link
        className="text-sm font-medium text-slate-600 hover:text-slate-950"
        href="/deals"
      >
        Back to deals
      </Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">Deal details</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-950">
            {deal.title}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {formatCurrency(deal.value)} | {display(deal.stage)}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            href={`/deals/${deal.id}/edit`}
          >
            Edit
          </Link>
          <button
            className="rounded-md border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
            disabled={isArchiving}
            onClick={handleArchive}
            type="button"
          >
            {isArchiving ? "Archiving..." : "Archive"}
          </button>
        </div>
      </div>

      {error && (
        <p
          className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {error}
        </p>
      )}

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(16rem,1fr)]">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold text-slate-900">Deal information</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Lead
              </dt>
              <dd className="mt-1 text-sm">
                <Link className="underline" href={`/leads/${deal.lead.id}`}>
                  {deal.lead.name}
                </Link>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Owner
              </dt>
              <dd className="mt-1 text-sm text-slate-900">
                {deal.owner.firstName} {deal.owner.lastName}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Company
              </dt>
              <dd className="mt-1 text-sm">
                {deal.company ? (
                  <Link
                    className="underline"
                    href={`/companies/${deal.company.id}`}
                  >
                    {deal.company.name}
                  </Link>
                ) : (
                  "None"
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Contact
              </dt>
              <dd className="mt-1 text-sm">
                {deal.contact ? (
                  <Link
                    className="underline"
                    href={`/contacts/${deal.contact.id}`}
                  >
                    {deal.contact.firstName} {deal.contact.lastName}
                  </Link>
                ) : (
                  "None"
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Expected close
              </dt>
              <dd className="mt-1 text-sm text-slate-900">
                {deal.expectedCloseDate
                  ? new Date(deal.expectedCloseDate).toLocaleDateString()
                  : "Not set"}
              </dd>
            </div>
          </dl>
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="font-semibold text-slate-900">Change stage</h2>
          <label
            className="mt-3 block text-sm font-medium text-slate-700"
            htmlFor="deal-stage"
          >
            Stage
            <select
              className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5"
              disabled={isSavingStage || deal.stage === "WON" || deal.stage === "LOST"}
              id="deal-stage"
              onChange={(event) => {
                const stage = dealStages.find(
                  (candidate) => candidate === event.target.value,
                );
                if (stage) void handleStageChange(stage);
              }}
              value={deal.stage}
            >
              {nextStages(deal.stage).map((stage) => (
                <option key={stage} value={stage}>
                  {display(stage)}
                </option>
              ))}
            </select>
          </label>
          {(deal.stage === "WON" || deal.stage === "LOST") && (
            <p className="mt-2 text-xs text-slate-500">
              Won and lost deals are terminal stages.
            </p>
          )}
        </section>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-lg font-semibold text-slate-900">
            Stage history
          </h2>
          {deal.stageHistory.length ? (
            <ol className="space-y-4">
              {deal.stageHistory.map((change) => (
                <li className="border-l-2 border-slate-200 pl-4" key={change.id}>
                  <p className="text-sm font-medium text-slate-900">
                    {change.fromStage
                      ? `${display(change.fromStage)} to ${display(change.toStage)}`
                      : `Deal created at ${display(change.toStage)}`}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {change.changedBy.firstName} {change.changedBy.lastName} |{" "}
                    {new Date(change.changedAt).toLocaleString()}
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-slate-500">No stage history yet.</p>
          )}
        </section>
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-lg font-semibold text-slate-900">Tasks</h2>
          <TaskPanel dealId={deal.id} />
        </section>
      </div>

      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">Activities</h2>
        <ActivityPanel dealId={deal.id} key={deal.id} />
      </section>
    </section>
  );
}

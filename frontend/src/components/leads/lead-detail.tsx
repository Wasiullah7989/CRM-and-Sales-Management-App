"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ActivityPanel } from "../activities/activity-panel";
import { apiRequest } from "../../lib/api";
import { getLead, type Lead } from "../../lib/leads";
import { TaskPanel } from "../tasks/task-panel";
import { LeadAiTools } from "./lead-ai-tools";
import { LeadDealsPanel } from "./lead-deals-panel";

const tabs = ["Overview", "Activities", "Deals", "Tasks"] as const;
type LeadTab = (typeof tabs)[number];

function displayEnum(value: string) {
  return value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function LeadDetail({ leadId }: { leadId: string }) {
  const router = useRouter();
  const [lead, setLead] = useState<Lead | null>(null);
  const [activeTab, setActiveTab] = useState<LeadTab>("Overview");
  const [isLoading, setIsLoading] = useState(true);
  const [isArchiving, setIsArchiving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getLead(leadId)
      .then((leadRecord) => {
        if (active) {
          setLead(leadRecord);
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load this lead.",
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [leadId]);

  async function archiveLead() {
    if (
      !window.confirm(
        `Archive "${lead?.name}"? It will be hidden from the lead list.`,
      )
    ) {
      return;
    }
    setError("");
    setIsArchiving(true);
    try {
      await apiRequest<Lead>(`/leads/${leadId}/archive`, { method: "PATCH" });
      router.push("/leads");
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to archive this lead.",
      );
      setIsArchiving(false);
    }
  }

  if (isLoading) {
    return <p className="text-sm text-slate-600">Loading lead...</p>;
  }

  if (!lead) {
    return (
      <section>
        <p
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {error || "Lead not found."}
        </p>
        <Link
          className="mt-4 inline-block text-sm font-medium underline"
          href="/leads"
        >
          Back to leads
        </Link>
      </section>
    );
  }

  return (
    <section>
      <Link
        className="text-sm font-medium text-slate-600 hover:text-slate-950"
        href="/leads"
      >
        Back to leads
      </Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">Lead details</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-950">
            {lead.name}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {lead.email ?? "No email address"}
            {lead.phone ? ` | ${lead.phone}` : ""}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            href={`/leads/${lead.id}/edit`}
          >
            Edit
          </Link>
          <button
            className="rounded-md border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
            disabled={isArchiving}
            onClick={archiveLead}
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

      <div className="mt-7 border-b border-slate-200">
        <div aria-label="Lead sections" className="flex gap-6" role="tablist">
          {tabs.map((tab) => (
            <button
              aria-controls="lead-tab-panel"
              aria-selected={activeTab === tab}
              className={`border-b-2 px-1 pb-3 text-sm font-medium ${activeTab === tab ? "border-slate-900 text-slate-950" : "border-transparent text-slate-500 hover:text-slate-800"}`}
              id={`lead-tab-${tab.toLowerCase()}`}
              key={tab}
              onClick={() => setActiveTab(tab)}
              role="tab"
              type="button"
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "Overview" ? (
        <dl
          aria-labelledby={`lead-tab-${activeTab.toLowerCase()}`}
          className="mt-5 grid gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:grid-cols-2"
          id="lead-tab-panel"
          role="tabpanel"
        >
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Status
            </dt>
            <dd className="mt-1 text-sm text-slate-900">
              {displayEnum(lead.status)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Priority
            </dt>
            <dd className="mt-1 text-sm text-slate-900">
              {displayEnum(lead.priority)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Source
            </dt>
            <dd className="mt-1 text-sm text-slate-900">
              {displayEnum(lead.source)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Owner
            </dt>
            <dd className="mt-1 text-sm text-slate-900">
              {lead.owner.firstName} {lead.owner.lastName}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Company
            </dt>
            <dd className="mt-1 text-sm text-slate-900">
              {lead.company ? (
                <Link
                  className="hover:underline"
                  href={`/companies/${lead.company.id}`}
                >
                  {lead.company.name}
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
            <dd className="mt-1 text-sm text-slate-900">
              {lead.contact ? (
                <Link
                  className="hover:underline"
                  href={`/contacts/${lead.contact.id}`}
                >
                  {lead.contact.firstName} {lead.contact.lastName}
                </Link>
              ) : (
                "None"
              )}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Created
            </dt>
            <dd className="mt-1 text-sm text-slate-900">
              {new Date(lead.createdAt).toLocaleString()}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Last updated
            </dt>
            <dd className="mt-1 text-sm text-slate-900">
              {new Date(lead.updatedAt).toLocaleString()}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Notes
            </dt>
            <dd className="mt-1 whitespace-pre-wrap text-sm text-slate-900">
              {lead.notes || "No notes yet."}
            </dd>
          </div>
        </dl>
      ) : (
        <div
          aria-labelledby={`lead-tab-${activeTab.toLowerCase()}`}
          className="mt-5"
          id="lead-tab-panel"
          role="tabpanel"
        >
          {activeTab === "Activities" && (
            <ActivityPanel key={lead.id} leadId={lead.id} />
          )}
          {activeTab === "Deals" && <LeadDealsPanel leadId={lead.id} />}
          {activeTab === "Tasks" && <TaskPanel leadId={lead.id} />}
        </div>
      )}
      {activeTab === "Overview" ? (
        <LeadAiTools key={lead.id} leadId={lead.id} />
      ) : null}
    </section>
  );
}

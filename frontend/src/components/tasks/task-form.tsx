"use client";

import { useEffect, useState, type FormEvent } from "react";
import { apiRequest, type AuthUser } from "../../lib/api";
import { getDeals, type DealSummary } from "../../lib/deals";
import { getLeads, type Lead, type UserSummary, getUsers } from "../../lib/leads";
import {
  getContacts,
  type Contact,
} from "../../lib/organizations";
import { createTask, type Task, type TaskPayload } from "../../lib/tasks";

const inputClass =
  "mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200";

export function TaskForm({
  initialLeadId,
  initialContactId,
  initialDealId,
  onCreated,
}: {
  initialLeadId?: string;
  initialContactId?: string;
  initialDealId?: string;
  onCreated?: (task: Task) => void;
}) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [deals, setDeals] = useState<DealSummary[]>([]);
  const [owners, setOwners] = useState<UserSummary[]>([]);
  const [ownerId, setOwnerId] = useState("");
  const [leadId, setLeadId] = useState(initialLeadId ?? "");
  const [contactId, setContactId] = useState(initialContactId ?? "");
  const [dealId, setDealId] = useState(initialDealId ?? "");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadOptions() {
      try {
        const currentUser = await apiRequest<AuthUser>("/auth/me");
        const query = new URLSearchParams({ page: "1", pageSize: "100" });
        const [leadPage, contactPage, dealPage, userList] = await Promise.all([
          getLeads(query),
          getContacts(query),
          getDeals(query),
          currentUser.role === "ADMIN" ? getUsers() : Promise.resolve([]),
        ]);
        if (!active) return;
        setUser(currentUser);
        setLeads(leadPage.data);
        setContacts(contactPage.data);
        setDeals(dealPage.data);
        setOwners(
          userList.filter(
            (candidate) =>
              candidate.role === "SALES_REP" && candidate.isActive,
          ),
        );
        if (currentUser.role === "SALES_REP") {
          setOwnerId(currentUser.id);
        } else {
          const initialOwner =
            leadPage.data.find((lead) => lead.id === initialLeadId)?.ownerId ??
            contactPage.data.find((contact) => contact.id === initialContactId)
              ?.ownerId ??
            dealPage.data.find((deal) => deal.id === initialDealId)?.ownerId ??
            "";
          setOwnerId(initialOwner);
        }
      } catch (requestError) {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load task options.",
          );
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void loadOptions();
    return () => {
      active = false;
    };
  }, [initialContactId, initialDealId, initialLeadId]);

  const availableLeads = leads.filter((lead) => lead.ownerId === ownerId);
  const availableContacts = contacts.filter(
    (contact) => contact.ownerId === ownerId,
  );
  const availableDeals = deals.filter((deal) => deal.ownerId === ownerId);
  const hasParent = Boolean(leadId || contactId || dealId);

  function changeOwner(value: string) {
    setOwnerId(value);
    setLeadId("");
    setContactId("");
    setDealId("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSaving(true);
    const form = event.currentTarget;
    const formData = new FormData(form);
    try {
      const dueAt = new Date(String(formData.get("dueAt") ?? ""));
      if (Number.isNaN(dueAt.getTime())) {
        throw new Error("Choose a valid due date and time.");
      }
      const payload: TaskPayload = {
        title: String(formData.get("title") ?? "").trim(),
        description: String(formData.get("description") ?? "").trim() || null,
        dueAt: dueAt.toISOString(),
        ...(user?.role === "ADMIN" ? { assigneeId: ownerId } : {}),
        ...(leadId ? { leadId } : {}),
        ...(contactId ? { contactId } : {}),
        ...(dealId ? { dealId } : {}),
      };
      const task = await createTask(payload);
      onCreated?.(task);
      form.reset();
      setLeadId(initialLeadId ?? "");
      setContactId(initialContactId ?? "");
      setDealId(initialDealId ?? "");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to create task.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) {
    return <p className="text-sm text-slate-600">Loading task options...</p>;
  }

  return (
    <form
      className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"
      onSubmit={handleSubmit}
    >
      <h2 className="font-semibold text-slate-900">Create a task</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label
          className="text-sm font-medium text-slate-700"
          htmlFor="task-title"
        >
          Title
          <input
            className={inputClass}
            id="task-title"
            maxLength={200}
            name="title"
            required
          />
        </label>
        <label
          className="text-sm font-medium text-slate-700"
          htmlFor="task-due-at"
        >
          Due date and time
          <input
            className={inputClass}
            id="task-due-at"
            name="dueAt"
            required
            type="datetime-local"
          />
        </label>
        <label
          className="text-sm font-medium text-slate-700 sm:col-span-2"
          htmlFor="task-description"
        >
          Description
          <textarea
            className={inputClass}
            id="task-description"
            maxLength={5000}
            name="description"
            rows={3}
          />
        </label>
        {user?.role === "ADMIN" && (
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="task-assignee"
          >
            Assign to
            <select
              className={inputClass}
              id="task-assignee"
              onChange={(event) => changeOwner(event.target.value)}
              required
              value={ownerId}
            >
              <option value="">Select a sales representative</option>
              {owners.map((owner) => (
                <option key={owner.id} value={owner.id}>
                  {owner.firstName} {owner.lastName}
                </option>
              ))}
            </select>
          </label>
        )}
        <label
          className="text-sm font-medium text-slate-700"
          htmlFor="task-lead"
        >
          Lead
          <select
            className={inputClass}
            id="task-lead"
            onChange={(event) => setLeadId(event.target.value)}
            value={leadId}
          >
            <option value="">No lead</option>
            {availableLeads.map((lead) => (
              <option key={lead.id} value={lead.id}>
                {lead.name}
              </option>
            ))}
          </select>
        </label>
        <label
          className="text-sm font-medium text-slate-700"
          htmlFor="task-contact"
        >
          Contact
          <select
            className={inputClass}
            id="task-contact"
            onChange={(event) => setContactId(event.target.value)}
            value={contactId}
          >
            <option value="">No contact</option>
            {availableContacts.map((contact) => (
              <option key={contact.id} value={contact.id}>
                {contact.firstName} {contact.lastName}
              </option>
            ))}
          </select>
        </label>
        <label
          className="text-sm font-medium text-slate-700 sm:col-span-2"
          htmlFor="task-deal"
        >
          Deal
          <select
            className={inputClass}
            id="task-deal"
            onChange={(event) => setDealId(event.target.value)}
            value={dealId}
          >
            <option value="">No deal</option>
            {availableDeals.map((deal) => (
              <option key={deal.id} value={deal.id}>
                {deal.title}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && (
        <p
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
          role="alert"
        >
          {error}
        </p>
      )}
      {!hasParent && (
        <p className="text-sm text-amber-700">
          Select at least one lead, contact, or deal.
        </p>
      )}
      {user?.role === "ADMIN" && owners.length === 0 && (
        <p className="text-sm text-amber-700">
          No active sales representatives are available.
        </p>
      )}
      <div className="flex justify-end">
        <button
          className="rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60"
          disabled={
            isSaving ||
            !hasParent ||
            (user?.role === "ADMIN" && (!ownerId || owners.length === 0))
          }
          type="submit"
        >
          {isSaving ? "Creating..." : "Create task"}
        </button>
      </div>
    </form>
  );
}

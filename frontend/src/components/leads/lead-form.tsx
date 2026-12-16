"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { apiRequest, type AuthUser } from "../../lib/api";
import {
  getLead,
  getUsers,
  leadPriorities,
  leadSources,
  leadStatuses,
  saveLead,
  type Lead,
  type LeadPayload,
  type UserSummary,
} from "../../lib/leads";
import {
  getCompanies,
  getContacts,
  type Company,
  type Contact,
} from "../../lib/organizations";

const inputClass =
  "mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200";

function displayEnum(value: string) {
  return value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function LeadForm({ leadId }: { leadId?: string }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [owners, setOwners] = useState<UserSummary[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [lead, setLead] = useState<Lead | null>(null);
  const [companyId, setCompanyId] = useState("");
  const [contactId, setContactId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    apiRequest<AuthUser>("/auth/me")
      .then((currentUser) => {
        if (active) setUser(currentUser);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to verify your session.",
          );
          setIsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const requests: Promise<unknown>[] = [];
    if (user.role === "ADMIN") {
      requests.push(
        getUsers().then((users) => {
          if (active) {
            setOwners(
              users.filter(
                (candidate) =>
                  candidate.role === "SALES_REP" && candidate.isActive,
              ),
            );
          }
        }),
      );
    }
    const companyQuery = new URLSearchParams({
      page: "1",
      pageSize: "100",
      sortBy: "name",
      sortOrder: "asc",
    });
    requests.push(
      getCompanies(companyQuery).then((response) => {
        if (active) setCompanies(response.data);
      }),
    );
    if (leadId) {
      requests.push(
        getLead(leadId).then((existingLead) => {
          if (active) {
            setLead(existingLead);
            setCompanyId(existingLead.companyId ?? "");
            setContactId(existingLead.contactId ?? "");
          }
        }),
      );
    }
    Promise.all(requests)
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load lead details.",
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [leadId, user]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const query = new URLSearchParams({
      page: "1",
      pageSize: "100",
      sortBy: "lastName",
      sortOrder: "asc",
    });
    if (companyId) query.set("companyId", companyId);
    getContacts(query)
      .then((response) => {
        if (active) setContacts(response.data);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load contacts.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [companyId, user]);

  const availableContacts = companyId
    ? contacts.filter((contact) => contact.companyId === companyId)
    : contacts;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSaving(true);
    const formData = new FormData(event.currentTarget);
    const payload: LeadPayload = {
      name: String(formData.get("name") ?? "").trim(),
      email: String(formData.get("email") ?? "").trim() || null,
      phone: String(formData.get("phone") ?? "").trim() || null,
      source: String(formData.get("source")) as LeadPayload["source"],
      status: String(formData.get("status")) as LeadPayload["status"],
      priority: String(formData.get("priority")) as LeadPayload["priority"],
      notes: String(formData.get("notes") ?? "").trim() || null,
      companyId: companyId || null,
      contactId: contactId || null,
    };
    if (user?.role === "ADMIN") {
      payload.ownerId = String(formData.get("ownerId") ?? "");
    }

    try {
      const savedLead = await saveLead(payload, leadId);
      router.push(leadId ? `/leads/${savedLead.id}` : "/leads");
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to save this lead.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) {
    return <p className="text-sm text-slate-600">Loading lead form...</p>;
  }

  if (leadId && !lead && error) {
    return (
      <section>
        <p
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {error}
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
    <section className="mx-auto max-w-3xl">
      <Link
        className="text-sm font-medium text-slate-600 hover:text-slate-950"
        href={leadId ? `/leads/${leadId}` : "/leads"}
      >
        {leadId ? "Back to lead" : "Back to leads"}
      </Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950">
        {leadId ? "Edit lead" : "Add a lead"}
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        Keep the contact details and sales status up to date.
      </p>

      <form
        className="mt-6 space-y-5 rounded-xl border border-slate-200 bg-white p-6"
        onSubmit={handleSubmit}
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="lead-name"
          >
            Name
            <input
              className={inputClass}
              defaultValue={lead?.name ?? ""}
              id="lead-name"
              maxLength={200}
              name="name"
              required
            />
          </label>
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="lead-email"
          >
            Email
            <input
              className={inputClass}
              defaultValue={lead?.email ?? ""}
              id="lead-email"
              maxLength={320}
              name="email"
              type="email"
            />
          </label>
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="lead-phone"
          >
            Phone
            <input
              className={inputClass}
              defaultValue={lead?.phone ?? ""}
              id="lead-phone"
              maxLength={40}
              name="phone"
              type="tel"
            />
          </label>
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="lead-source"
          >
            Source
            <select
              className={inputClass}
              defaultValue={lead?.source ?? "OTHER"}
              id="lead-source"
              name="source"
            >
              {leadSources.map((source) => (
                <option key={source} value={source}>
                  {displayEnum(source)}
                </option>
              ))}
            </select>
          </label>
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="lead-status"
          >
            Status
            <select
              className={inputClass}
              defaultValue={lead?.status ?? "NEW"}
              id="lead-status"
              name="status"
            >
              {leadStatuses.map((status) => (
                <option key={status} value={status}>
                  {displayEnum(status)}
                </option>
              ))}
            </select>
          </label>
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="lead-priority"
          >
            Priority
            <select
              className={inputClass}
              defaultValue={lead?.priority ?? "MEDIUM"}
              id="lead-priority"
              name="priority"
            >
              {leadPriorities.map((priority) => (
                <option key={priority} value={priority}>
                  {displayEnum(priority)}
                </option>
              ))}
            </select>
          </label>
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="lead-company"
          >
            Company
            <select
              className={inputClass}
              id="lead-company"
              onChange={(event) => {
                setCompanyId(event.target.value);
                setContactId("");
              }}
              value={companyId}
            >
              <option value="">No company</option>
              {companies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name}
                </option>
              ))}
            </select>
          </label>
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="lead-contact"
          >
            Contact
            <select
              className={inputClass}
              id="lead-contact"
              onChange={(event) => {
                const selected = availableContacts.find(
                  (candidate) => candidate.id === event.target.value,
                );
                setContactId(event.target.value);
                if (!companyId && selected?.companyId) {
                  setCompanyId(selected.companyId);
                }
              }}
              value={contactId}
            >
              <option value="">No contact</option>
              {availableContacts.map((contact) => (
                <option key={contact.id} value={contact.id}>
                  {contact.firstName} {contact.lastName}
                  {contact.email ? ` (${contact.email})` : ""}
                </option>
              ))}
            </select>
          </label>
          {user?.role === "ADMIN" && (
            <label
              className="text-sm font-medium text-slate-700 sm:col-span-2"
              htmlFor="lead-owner"
            >
              Owner
              <select
                className={inputClass}
                defaultValue={lead?.ownerId ?? ""}
                id="lead-owner"
                name="ownerId"
                required
              >
                <option disabled value="">
                  Select an active sales representative
                </option>
                {owners.map((owner) => (
                  <option key={owner.id} value={owner.id}>
                    {owner.firstName} {owner.lastName} ({owner.email})
                  </option>
                ))}
              </select>
              {owners.length === 0 && (
                <span className="mt-1 block text-xs font-normal text-amber-700">
                  No active sales representatives are available. Add or activate
                  a sales rep first.
                </span>
              )}
            </label>
          )}
        </div>
        <label
          className="block text-sm font-medium text-slate-700"
          htmlFor="lead-notes"
        >
          Notes
          <textarea
            className={`${inputClass} min-h-32 resize-y`}
            defaultValue={lead?.notes ?? ""}
            id="lead-notes"
            maxLength={10000}
            name="notes"
          />
        </label>
        {error && (
          <p
            className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            role="alert"
          >
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4">
          <Link
            className="rounded-md border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            href={leadId ? `/leads/${leadId}` : "/leads"}
          >
            Cancel
          </Link>
          <button
            className="rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={
              isSaving || (user?.role === "ADMIN" && owners.length === 0)
            }
            type="submit"
          >
            {isSaving ? "Saving..." : leadId ? "Save changes" : "Create lead"}
          </button>
        </div>
      </form>
    </section>
  );
}

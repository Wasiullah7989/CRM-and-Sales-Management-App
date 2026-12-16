"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { apiRequest, type AuthUser } from "../../lib/api";
import { getDeal, saveDeal, type DealPayload } from "../../lib/deals";
import { getLeads, getUsers, type Lead, type UserSummary } from "../../lib/leads";
import {
  getCompanies,
  getContacts,
  type Company,
  type Contact,
} from "../../lib/organizations";

const inputClass =
  "mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200";

export function DealForm({
  dealId,
  initialLeadId,
}: {
  dealId?: string;
  initialLeadId?: string;
}) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [deal, setDeal] = useState<Awaited<ReturnType<typeof getDeal>> | null>(
    null,
  );
  const [leads, setLeads] = useState<Lead[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [owners, setOwners] = useState<UserSummary[]>([]);
  const [ownerId, setOwnerId] = useState("");
  const [leadId, setLeadId] = useState(initialLeadId ?? "");
  const [companyId, setCompanyId] = useState("");
  const [contactId, setContactId] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadOptions() {
      try {
        const currentUser = await apiRequest<AuthUser>("/auth/me");
        const query = new URLSearchParams({ page: "1", pageSize: "100" });
        const [leadPage, companyPage, contactPage, userList, savedDeal] =
          await Promise.all([
            getLeads(query),
            getCompanies(query),
            getContacts(query),
            currentUser.role === "ADMIN" ? getUsers() : Promise.resolve([]),
            dealId ? getDeal(dealId) : Promise.resolve(null),
          ]);
        if (!active) return;
        setUser(currentUser);
        setLeads(leadPage.data);
        setCompanies(companyPage.data);
        setContacts(contactPage.data);
        setOwners(
          userList.filter(
            (candidate) =>
              candidate.role === "SALES_REP" && candidate.isActive,
          ),
        );
        if (savedDeal) {
          setDeal(savedDeal);
          setOwnerId(savedDeal.ownerId);
          setLeadId(savedDeal.leadId);
          setCompanyId(savedDeal.companyId ?? "");
          setContactId(savedDeal.contactId ?? "");
        } else if (currentUser.role === "SALES_REP") {
          setOwnerId(currentUser.id);
          const selectedLead = leadPage.data.find(
            (lead) => lead.id === initialLeadId,
          );
          if (selectedLead) {
            setCompanyId(selectedLead.companyId ?? "");
            setContactId(selectedLead.contactId ?? "");
          }
        } else {
          const selectedLead = leadPage.data.find(
            (lead) => lead.id === initialLeadId,
          );
          setOwnerId(selectedLead?.ownerId ?? "");
          setCompanyId(selectedLead?.companyId ?? "");
          setContactId(selectedLead?.contactId ?? "");
        }
      } catch (requestError) {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load deal details.",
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
  }, [dealId, initialLeadId]);

  const availableLeads = leads.filter((lead) => lead.ownerId === ownerId);
  const availableCompanies = companies.filter(
    (company) => company.ownerId === ownerId,
  );
  const availableContacts = contacts.filter(
    (contact) => contact.ownerId === ownerId,
  );

  function handleOwnerChange(value: string) {
    setOwnerId(value);
    setLeadId("");
    setCompanyId("");
    setContactId("");
  }

  function handleLeadChange(value: string) {
    setLeadId(value);
    const selectedLead = leads.find((lead) => lead.id === value);
    setCompanyId(selectedLead?.companyId ?? "");
    setContactId(selectedLead?.contactId ?? "");
  }

  function handleCompanyChange(value: string) {
    setCompanyId(value);
    const selectedContact = contacts.find(
      (contact) => contact.id === contactId,
    );
    if (selectedContact?.companyId && selectedContact.companyId !== value) {
      setContactId("");
    }
  }

  function handleContactChange(value: string) {
    setContactId(value);
    const selectedContact = contacts.find(
      (contact) => contact.id === value,
    );
    if (selectedContact?.companyId) {
      setCompanyId(selectedContact.companyId);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!companyId && !contactId) {
      setError("Select a company or contact for this deal.");
      return;
    }
    setIsSaving(true);
    const formData = new FormData(event.currentTarget);
    const rawValue = String(formData.get("value") ?? "0");
    const payload: DealPayload = {
      title: String(formData.get("title") ?? "").trim(),
      value: Number(rawValue),
      expectedCloseDate:
        String(formData.get("expectedCloseDate") ?? "") || null,
      leadId,
      companyId: companyId || null,
      contactId: contactId || null,
      ...(user?.role === "ADMIN" ? { ownerId } : {}),
    };
    try {
      const saved = await saveDeal(payload, dealId);
      router.push(`/deals/${saved.id}`);
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to save deal.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading) {
    return <p className="text-sm text-slate-600">Loading deal form...</p>;
  }
  if (dealId && !deal && error) {
    return (
      <section>
        <p
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {error}
        </p>
        <Link className="mt-4 inline-block text-sm underline" href="/deals">
          Back to deals
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-3xl">
      <Link
        className="text-sm font-medium text-slate-600 hover:text-slate-950"
        href={dealId ? `/deals/${dealId}` : "/deals"}
      >
        {dealId ? "Back to deal" : "Back to deals"}
      </Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950">
        {dealId ? "Edit deal" : "Create a deal"}
      </h1>
      <form
        className="mt-6 space-y-5 rounded-xl border border-slate-200 bg-white p-6"
        onSubmit={handleSubmit}
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <label
            className="text-sm font-medium text-slate-700 sm:col-span-2"
            htmlFor="deal-title"
          >
            Deal title
            <input
              className={inputClass}
              defaultValue={deal?.title ?? ""}
              id="deal-title"
              maxLength={200}
              name="title"
              required
            />
          </label>
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="deal-value"
          >
            Value
            <input
              className={inputClass}
              defaultValue={String(deal?.value ?? 0)}
              id="deal-value"
              min="0"
              name="value"
              required
              step="0.01"
              type="number"
            />
          </label>
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="deal-close-date"
          >
            Expected close date
            <input
              className={inputClass}
              defaultValue={deal?.expectedCloseDate?.slice(0, 10) ?? ""}
              id="deal-close-date"
              name="expectedCloseDate"
              type="date"
            />
          </label>
          {user?.role === "ADMIN" && (
            <label
              className="text-sm font-medium text-slate-700 sm:col-span-2"
              htmlFor="deal-owner"
            >
              Owner
              <select
                className={inputClass}
                id="deal-owner"
                onChange={(event) => handleOwnerChange(event.target.value)}
                required
                value={ownerId}
              >
                <option value="">Select an active sales representative</option>
                {owners.map((owner) => (
                  <option key={owner.id} value={owner.id}>
                    {owner.firstName} {owner.lastName}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label
            className="text-sm font-medium text-slate-700 sm:col-span-2"
            htmlFor="deal-lead"
          >
            Lead
            <select
              className={inputClass}
              id="deal-lead"
              onChange={(event) => handleLeadChange(event.target.value)}
              required
              value={leadId}
            >
              <option value="">Select a lead</option>
              {availableLeads.map((lead) => (
                <option key={lead.id} value={lead.id}>
                  {lead.name}
                </option>
              ))}
            </select>
          </label>
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="deal-company"
          >
            Company
            <select
              className={inputClass}
              id="deal-company"
              onChange={(event) => handleCompanyChange(event.target.value)}
              value={companyId}
            >
              <option value="">No company</option>
              {availableCompanies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name}
                </option>
              ))}
            </select>
          </label>
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="deal-contact"
          >
            Contact
            <select
              className={inputClass}
              id="deal-contact"
              onChange={(event) => handleContactChange(event.target.value)}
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
        </div>
        {user?.role === "ADMIN" && owners.length === 0 && (
          <p className="text-sm text-amber-700">
            No active sales representatives are available.
          </p>
        )}
        {error && (
          <p
            className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
            role="alert"
          >
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <Link
            className="rounded-md border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            href={dealId ? `/deals/${dealId}` : "/deals"}
          >
            Cancel
          </Link>
          <button
            className="rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60"
            disabled={
              isSaving ||
              !leadId ||
              (!companyId && !contactId) ||
              (user?.role === "ADMIN" && (!ownerId || owners.length === 0))
            }
            type="submit"
          >
            {isSaving
              ? "Saving..."
              : dealId
                ? "Save changes"
                : "Create deal"}
          </button>
        </div>
      </form>
    </section>
  );
}

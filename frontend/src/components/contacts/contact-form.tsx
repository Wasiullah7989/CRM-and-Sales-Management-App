"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { apiRequest, type AuthUser } from "../../lib/api";
import { getUsers, type UserSummary } from "../../lib/leads";
import {
  getCompanies,
  getContact,
  saveContact,
  type Company,
  type Contact,
  type ContactPayload,
} from "../../lib/organizations";

const inputClass =
  "mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200";

export function ContactForm({
  contactId,
  initialCompanyId,
}: {
  contactId?: string;
  initialCompanyId?: string;
}) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [owners, setOwners] = useState<UserSummary[]>([]);
  const [contact, setContact] = useState<Contact | null>(null);
  const [selectedCompanyId, setSelectedCompanyId] = useState(
    initialCompanyId ?? "",
  );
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
    const companyQuery = new URLSearchParams({
      page: "1",
      pageSize: "100",
      sortBy: "name",
      sortOrder: "asc",
    });
    const requests: Promise<unknown>[] = [
      getCompanies(companyQuery).then((response) => {
        if (active) setCompanies(response.data);
      }),
    ];
    if (user.role === "ADMIN") {
      requests.push(
        getUsers().then((users) => {
          if (active)
            setOwners(
              users.filter(
                (candidate) =>
                  candidate.role === "SALES_REP" && candidate.isActive,
              ),
            );
        }),
      );
    }
    if (contactId) {
      requests.push(
        getContact(contactId).then((record) => {
          if (active) {
            setContact(record);
            setSelectedCompanyId(record.companyId ?? "");
          }
        }),
      );
    }
    Promise.all(requests)
      .catch((requestError: unknown) => {
        if (active)
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load contact details.",
          );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [contactId, user]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSaving(true);
    const formData = new FormData(event.currentTarget);
    const payload: ContactPayload = {
      firstName: String(formData.get("firstName") ?? "").trim(),
      lastName: String(formData.get("lastName") ?? "").trim(),
      email: String(formData.get("email") ?? "").trim() || null,
      phone: String(formData.get("phone") ?? "").trim() || null,
      companyId: String(formData.get("companyId") ?? "") || null,
    };
    if (user?.role === "ADMIN") {
      payload.ownerId = String(formData.get("ownerId") ?? "");
    }
    try {
      const saved = await saveContact(payload, contactId);
      router.push(contactId ? `/contacts/${saved.id}` : "/contacts");
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to save contact.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading)
    return <p className="text-sm text-slate-600">Loading contact form...</p>;
  if (contactId && !contact && error) {
    return (
      <section>
        <p
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {error}
        </p>
        <Link className="mt-4 inline-block text-sm underline" href="/contacts">
          Back to contacts
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-3xl">
      <Link
        className="text-sm font-medium text-slate-600 hover:text-slate-950"
        href={contactId ? `/contacts/${contactId}` : "/contacts"}
      >
        {contactId ? "Back to contact" : "Back to contacts"}
      </Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950">
        {contactId ? "Edit contact" : "Add a contact"}
      </h1>
      <form
        className="mt-6 space-y-5 rounded-xl border border-slate-200 bg-white p-6"
        onSubmit={handleSubmit}
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="contact-first-name"
          >
            First name
            <input
              className={inputClass}
              defaultValue={contact?.firstName ?? ""}
              id="contact-first-name"
              maxLength={100}
              name="firstName"
              required
            />
          </label>
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="contact-last-name"
          >
            Last name
            <input
              className={inputClass}
              defaultValue={contact?.lastName ?? ""}
              id="contact-last-name"
              maxLength={100}
              name="lastName"
              required
            />
          </label>
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="contact-email"
          >
            Email
            <input
              className={inputClass}
              defaultValue={contact?.email ?? ""}
              id="contact-email"
              maxLength={320}
              name="email"
              type="email"
            />
          </label>
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="contact-phone"
          >
            Phone
            <input
              className={inputClass}
              defaultValue={contact?.phone ?? ""}
              id="contact-phone"
              maxLength={40}
              name="phone"
              type="tel"
            />
          </label>
          <label
            className="text-sm font-medium text-slate-700 sm:col-span-2"
            htmlFor="contact-company"
          >
            Company
            <select
              className={inputClass}
              value={selectedCompanyId}
              onChange={(event) => setSelectedCompanyId(event.target.value)}
              id="contact-company"
              name="companyId"
            >
              <option value="">No company</option>
              {companies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name}
                </option>
              ))}
            </select>
          </label>
          {user?.role === "ADMIN" && (
            <label
              className="text-sm font-medium text-slate-700 sm:col-span-2"
              htmlFor="contact-owner"
            >
              Owner
              <select
                className={inputClass}
                defaultValue={contact?.ownerId ?? ""}
                id="contact-owner"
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
                  No active sales representatives are available.
                </span>
              )}
            </label>
          )}
        </div>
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
            href={contactId ? `/contacts/${contactId}` : "/contacts"}
          >
            Cancel
          </Link>
          <button
            className="rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60"
            disabled={
              isSaving || (user?.role === "ADMIN" && owners.length === 0)
            }
            type="submit"
          >
            {isSaving
              ? "Saving..."
              : contactId
                ? "Save changes"
                : "Create contact"}
          </button>
        </div>
      </form>
    </section>
  );
}

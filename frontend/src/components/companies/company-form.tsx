"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { apiRequest, type AuthUser } from "../../lib/api";
import { getUsers, type UserSummary } from "../../lib/leads";
import {
  getCompany,
  saveCompany,
  type Company,
  type CompanyPayload,
} from "../../lib/organizations";

const inputClass =
  "mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200";

export function CompanyForm({ companyId }: { companyId?: string }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [owners, setOwners] = useState<UserSummary[]>([]);
  const [company, setCompany] = useState<Company | null>(null);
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
    if (companyId) {
      requests.push(
        getCompany(companyId).then((record) => {
          if (active) setCompany(record);
        }),
      );
    }
    Promise.all(requests)
      .catch((requestError: unknown) => {
        if (active)
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load company details.",
          );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [companyId, user]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSaving(true);
    const formData = new FormData(event.currentTarget);
    const payload: CompanyPayload = {
      name: String(formData.get("name") ?? "").trim(),
      website: String(formData.get("website") ?? "").trim() || null,
      industry: String(formData.get("industry") ?? "").trim() || null,
    };
    if (user?.role === "ADMIN") {
      payload.ownerId = String(formData.get("ownerId") ?? "");
    }
    try {
      const saved = await saveCompany(payload, companyId);
      router.push(companyId ? `/companies/${saved.id}` : "/companies");
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to save the company.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  if (isLoading)
    return <p className="text-sm text-slate-600">Loading company form...</p>;
  if (companyId && !company && error) {
    return (
      <section>
        <p
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {error}
        </p>
        <Link className="mt-4 inline-block text-sm underline" href="/companies">
          Back to companies
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-3xl">
      <Link
        className="text-sm font-medium text-slate-600 hover:text-slate-950"
        href={companyId ? `/companies/${companyId}` : "/companies"}
      >
        {companyId ? "Back to company" : "Back to companies"}
      </Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950">
        {companyId ? "Edit company" : "Add a company"}
      </h1>
      <form
        className="mt-6 space-y-5 rounded-xl border border-slate-200 bg-white p-6"
        onSubmit={handleSubmit}
      >
        <label
          className="block text-sm font-medium text-slate-700"
          htmlFor="company-name"
        >
          Name
          <input
            className={inputClass}
            defaultValue={company?.name ?? ""}
            id="company-name"
            maxLength={200}
            name="name"
            required
          />
        </label>
        <div className="grid gap-5 sm:grid-cols-2">
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="company-website"
          >
            Website
            <input
              className={inputClass}
              defaultValue={company?.website ?? ""}
              id="company-website"
              maxLength={2048}
              name="website"
              placeholder="https://example.com"
              type="url"
            />
          </label>
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="company-industry"
          >
            Industry
            <input
              className={inputClass}
              defaultValue={company?.industry ?? ""}
              id="company-industry"
              maxLength={120}
              name="industry"
            />
          </label>
        </div>
        {user?.role === "ADMIN" && (
          <label
            className="block text-sm font-medium text-slate-700"
            htmlFor="company-owner"
          >
            Owner
            <select
              className={inputClass}
              defaultValue={company?.ownerId ?? ""}
              id="company-owner"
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
            href={companyId ? `/companies/${companyId}` : "/companies"}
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
              : companyId
                ? "Save changes"
                : "Create company"}
          </button>
        </div>
      </form>
    </section>
  );
}

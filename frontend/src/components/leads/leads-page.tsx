"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiRequest, type AuthUser } from "../../lib/api";
import {
  getLeads,
  getUsers,
  leadSources,
  leadStatuses,
  type Lead,
  type LeadListResponse,
  type UserSummary,
} from "../../lib/leads";

const fieldClass =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200";

function displayEnum(value: string) {
  return value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function ownerName(lead: Lead) {
  return `${lead.owner.firstName} ${lead.owner.lastName}`;
}

export function LeadsPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [owners, setOwners] = useState<UserSummary[]>([]);
  const [filters, setFilters] = useState({
    search: "",
    status: "",
    source: "",
    ownerId: "",
    sortBy: "createdAt",
    sortOrder: "desc",
    pageSize: "20",
  });
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<LeadListResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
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
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (user?.role !== "ADMIN") return;
    let active = true;
    getUsers()
      .then((users) => {
        if (active)
          setOwners(
            users.filter((candidate) => candidate.role === "SALES_REP"),
          );
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load sales representatives.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      const query = new URLSearchParams({
        page: String(page),
        pageSize: filters.pageSize,
        sortBy: filters.sortBy,
        sortOrder: filters.sortOrder,
      });
      if (filters.search.trim()) query.set("search", filters.search.trim());
      if (filters.status) query.set("status", filters.status);
      if (filters.source) query.set("source", filters.source);
      if (filters.ownerId) query.set("ownerId", filters.ownerId);

      setIsLoading(true);
      setError("");
      getLeads(query)
        .then((response) => {
          if (active) setResult(response);
        })
        .catch((requestError: unknown) => {
          if (active) {
            setError(
              requestError instanceof Error
                ? requestError.message
                : "Unable to load leads.",
            );
          }
        })
        .finally(() => {
          if (active) setIsLoading(false);
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [filters, page]);

  function updateFilter(key: keyof typeof filters, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  }

  const totalPages = result?.meta.totalPages ?? 0;

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">CRM workspace</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
            Leads
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Manage prospects and track their progress.
          </p>
        </div>
        <Link
          className="rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
          href="/leads/new"
        >
          Add lead
        </Link>
      </div>

      <div className="mt-7 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm font-medium text-slate-700">
          Search
          <input
            className={`${fieldClass} mt-1.5`}
            onChange={(event) => updateFilter("search", event.target.value)}
            placeholder="Name or email"
            type="search"
            value={filters.search}
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          Status
          <select
            className={`${fieldClass} mt-1.5`}
            onChange={(event) => updateFilter("status", event.target.value)}
            value={filters.status}
          >
            <option value="">All statuses</option>
            {leadStatuses.map((status) => (
              <option key={status} value={status}>
                {displayEnum(status)}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">
          Source
          <select
            className={`${fieldClass} mt-1.5`}
            onChange={(event) => updateFilter("source", event.target.value)}
            value={filters.source}
          >
            <option value="">All sources</option>
            {leadSources.map((source) => (
              <option key={source} value={source}>
                {displayEnum(source)}
              </option>
            ))}
          </select>
        </label>
        {user?.role === "ADMIN" ? (
          <label className="text-sm font-medium text-slate-700">
            Owner
            <select
              className={`${fieldClass} mt-1.5`}
              onChange={(event) => updateFilter("ownerId", event.target.value)}
              value={filters.ownerId}
            >
              <option value="">All owners</option>
              {owners.map((owner) => (
                <option key={owner.id} value={owner.id}>
                  {owner.firstName} {owner.lastName}
                  {!owner.isActive ? " (inactive)" : ""}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="text-sm text-slate-600">
          {isLoading
            ? "Loading leads..."
            : `${result?.meta.total ?? 0} ${result?.meta.total === 1 ? "lead" : "leads"}`}
        </p>
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <label htmlFor="lead-sort">Sort by</label>
          <select
            className="rounded-md border border-slate-300 bg-white px-2 py-1.5"
            id="lead-sort"
            onChange={(event) => updateFilter("sortBy", event.target.value)}
            value={filters.sortBy}
          >
            <option value="createdAt">Date added</option>
            <option value="updatedAt">Recently updated</option>
            <option value="name">Name</option>
          </select>
          <button
            aria-label={`Sort ${filters.sortOrder === "desc" ? "ascending" : "descending"}`}
            className="rounded-md border border-slate-300 px-2 py-1.5 hover:bg-slate-50"
            onClick={() =>
              updateFilter(
                "sortOrder",
                filters.sortOrder === "desc" ? "asc" : "desc",
              )
            }
            type="button"
          >
            {filters.sortBy === "name"
              ? filters.sortOrder === "asc"
                ? "A to Z"
                : "Z to A"
              : filters.sortOrder === "desc"
                ? "Newest first"
                : "Oldest first"}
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

      <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3" scope="col">
                  Lead
                </th>
                <th className="px-5 py-3" scope="col">
                  Status
                </th>
                <th className="px-5 py-3" scope="col">
                  Source
                </th>
                <th className="px-5 py-3" scope="col">
                  Priority
                </th>
                {user?.role === "ADMIN" && (
                  <th className="px-5 py-3" scope="col">
                    Owner
                  </th>
                )}
                <th className="px-5 py-3" scope="col">
                  Updated
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!isLoading &&
                result?.data.map((lead) => (
                  <tr className="hover:bg-slate-50" key={lead.id}>
                    <td className="px-5 py-4">
                      <Link
                        className="font-semibold text-slate-900 hover:underline"
                        href={`/leads/${lead.id}`}
                      >
                        {lead.name}
                      </Link>
                      <p className="mt-1 text-slate-500">
                        {lead.email ?? lead.phone ?? "No contact details"}
                      </p>
                      {lead.company && (
                        <p className="mt-1 text-xs text-slate-500">
                          {lead.company.name}
                          {lead.contact
                            ? ` | ${lead.contact.firstName} ${lead.contact.lastName}`
                            : ""}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-4 text-slate-700">
                      {displayEnum(lead.status)}
                    </td>
                    <td className="px-5 py-4 text-slate-700">
                      {displayEnum(lead.source)}
                    </td>
                    <td className="px-5 py-4 text-slate-700">
                      {displayEnum(lead.priority)}
                    </td>
                    {user?.role === "ADMIN" && (
                      <td className="px-5 py-4 text-slate-700">
                        {ownerName(lead)}
                      </td>
                    )}
                    <td className="whitespace-nowrap px-5 py-4 text-slate-500">
                      {new Date(lead.updatedAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              {!isLoading && result?.data.length === 0 && (
                <tr>
                  <td
                    className="px-5 py-12 text-center text-slate-500"
                    colSpan={user?.role === "ADMIN" ? 6 : 5}
                  >
                    No leads found. Try changing your filters or add a lead.
                  </td>
                </tr>
              )}
              {isLoading && (
                <tr>
                  <td
                    className="px-5 py-12 text-center text-slate-500"
                    colSpan={user?.role === "ADMIN" ? 6 : 5}
                  >
                    Loading leads...
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm text-slate-600">
          Rows per page
          <select
            className="rounded-md border border-slate-300 bg-white px-2 py-1.5"
            onChange={(event) => updateFilter("pageSize", event.target.value)}
            value={filters.pageSize}
          >
            {["20", "50", "100"].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-slate-600">
            Page {result?.meta.page ?? 1} of {Math.max(totalPages, 1)}
          </span>
          <button
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={page <= 1 || isLoading}
            onClick={() => setPage((current) => current - 1)}
            type="button"
          >
            Previous
          </button>
          <button
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!result || page >= totalPages || isLoading}
            onClick={() => setPage((current) => current + 1)}
            type="button"
          >
            Next
          </button>
        </div>
      </div>
    </section>
  );
}

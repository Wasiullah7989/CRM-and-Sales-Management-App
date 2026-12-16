"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiRequest, type AuthUser } from "../../lib/api";
import { getUsers, type UserSummary } from "../../lib/leads";
import {
  getCompanies,
  type Company,
  type PageResult,
} from "../../lib/organizations";

const fieldClass =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200";

export function CompaniesPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [owners, setOwners] = useState<UserSummary[]>([]);
  const [search, setSearch] = useState("");
  const [ownerId, setOwnerId] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PageResult<Company> | null>(null);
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
        if (active)
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load sales reps.",
          );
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
        pageSize: "20",
        sortBy: "name",
        sortOrder: "asc",
      });
      if (search.trim()) query.set("search", search.trim());
      if (ownerId) query.set("ownerId", ownerId);
      setIsLoading(true);
      setError("");
      getCompanies(query)
        .then((response) => {
          if (active) setResult(response);
        })
        .catch((requestError: unknown) => {
          if (active)
            setError(
              requestError instanceof Error
                ? requestError.message
                : "Unable to load companies.",
            );
        })
        .finally(() => {
          if (active) setIsLoading(false);
        });
    }, 200);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [ownerId, page, search]);

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">CRM workspace</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
            Companies
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Manage organizations and their connected records.
          </p>
        </div>
        <Link
          className="rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
          href="/companies/new"
        >
          Add company
        </Link>
      </div>

      <div className="mt-7 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
        <label className="text-sm font-medium text-slate-700">
          Search companies
          <input
            className={`${fieldClass} mt-1.5`}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Name, industry, or website"
            type="search"
            value={search}
          />
        </label>
        {user?.role === "ADMIN" && (
          <label className="text-sm font-medium text-slate-700">
            Owner
            <select
              className={`${fieldClass} mt-1.5`}
              onChange={(event) => {
                setOwnerId(event.target.value);
                setPage(1);
              }}
              value={ownerId}
            >
              <option value="">All owners</option>
              {owners.map((owner) => (
                <option key={owner.id} value={owner.id}>
                  {owner.firstName} {owner.lastName}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <p aria-live="polite" className="mt-4 text-sm text-slate-600">
        {isLoading
          ? "Loading companies..."
          : `${result?.meta.total ?? 0} ${result?.meta.total === 1 ? "company" : "companies"}`}
      </p>
      {error && (
        <p
          className="mt-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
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
                  Company
                </th>
                <th className="px-5 py-3" scope="col">
                  Industry
                </th>
                <th className="px-5 py-3" scope="col">
                  Website
                </th>
                {user?.role === "ADMIN" && (
                  <th className="px-5 py-3" scope="col">
                    Owner
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {result?.data.map((company) => (
                <tr className="hover:bg-slate-50" key={company.id}>
                  <td className="px-5 py-4">
                    <Link
                      className="font-semibold text-slate-900 hover:underline"
                      href={`/companies/${company.id}`}
                    >
                      {company.name}
                    </Link>
                  </td>
                  <td className="px-5 py-4 text-slate-700">
                    {company.industry ?? "—"}
                  </td>
                  <td className="px-5 py-4 text-slate-700">
                    {company.website ? (
                      <a
                        className="hover:underline"
                        href={company.website}
                        rel="noreferrer"
                        target="_blank"
                      >
                        {company.website}
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                  {user?.role === "ADMIN" && (
                    <td className="px-5 py-4 text-slate-700">
                      {company.owner.firstName} {company.owner.lastName}
                    </td>
                  )}
                </tr>
              ))}
              {!isLoading && result?.data.length === 0 && (
                <tr>
                  <td
                    className="px-5 py-12 text-center text-slate-500"
                    colSpan={user?.role === "ADMIN" ? 4 : 3}
                  >
                    No companies found. Try another search or add a company.
                  </td>
                </tr>
              )}
              {isLoading && (
                <tr>
                  <td
                    className="px-5 py-12 text-center text-slate-500"
                    colSpan={user?.role === "ADMIN" ? 4 : 3}
                  >
                    Loading companies...
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <div className="mt-4 flex justify-end gap-3 text-sm">
        <span className="self-center text-slate-600">
          Page {page} of {Math.max(result?.meta.totalPages ?? 0, 1)}
        </span>
        <button
          className="rounded-md border border-slate-300 px-3 py-1.5 disabled:opacity-50"
          disabled={page <= 1 || isLoading}
          onClick={() => setPage((value) => value - 1)}
          type="button"
        >
          Previous
        </button>
        <button
          className="rounded-md border border-slate-300 px-3 py-1.5 disabled:opacity-50"
          disabled={isLoading || !result || page >= result.meta.totalPages}
          onClick={() => setPage((value) => value + 1)}
          type="button"
        >
          Next
        </button>
      </div>
    </section>
  );
}

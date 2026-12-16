"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  dealStages,
  getDeals,
  type DealPage,
} from "../../lib/deals";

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

export function DealsPage() {
  const [results, setResults] = useState<DealPage>({
    data: [],
    meta: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
  });
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [stage, setStage] = useState("");
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const query = new URLSearchParams({
      page: String(page),
      pageSize: "20",
      sortBy: "createdAt",
      sortOrder: "desc",
    });
    if (search) query.set("search", search);
    if (stage) query.set("stage", stage);
    getDeals(query)
      .then((response) => {
        if (active) setResults(response);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load deals.",
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, search, stage]);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setError("");
    setPage(1);
    setSearch(searchInput.trim());
  }

  function handleStageChange(value: string) {
    setIsLoading(true);
    setError("");
    setPage(1);
    setStage(value);
  }

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">Sales workflow</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-950">
            Deals
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Manage pipeline value and move deals through their stages.
          </p>
        </div>
        <Link
          className="rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
          href="/deals/new"
        >
          Create deal
        </Link>
      </div>

      <div className="mt-6 flex flex-wrap items-end gap-3">
        <form className="flex min-w-64 flex-1 gap-2" onSubmit={handleSearch}>
          <label className="sr-only" htmlFor="deals-search">
            Search deals
          </label>
          <input
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
            id="deals-search"
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search by deal title"
            value={searchInput}
          />
          <button
            className="rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            type="submit"
          >
            Search
          </button>
        </form>
        <label className="text-sm font-medium text-slate-700">
          Stage
          <select
            className="ml-2 rounded-md border border-slate-300 bg-white px-3 py-2.5"
            onChange={(event) => handleStageChange(event.target.value)}
            value={stage}
          >
            <option value="">All stages</option>
            {dealStages.map((dealStage) => (
              <option key={dealStage} value={dealStage}>
                {display(dealStage)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && (
        <p
          className="mt-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {error}
        </p>
      )}
      <div className="mt-5 overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3 font-semibold" scope="col">Deal</th>
                <th className="px-5 py-3 font-semibold" scope="col">Stage</th>
                <th className="px-5 py-3 font-semibold" scope="col">Value</th>
                <th className="px-5 py-3 font-semibold" scope="col">Lead</th>
                <th className="px-5 py-3 font-semibold" scope="col">Owner</th>
                <th className="px-5 py-3 font-semibold" scope="col">Close date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {results.data.map((deal) => (
                <tr className="hover:bg-slate-50" key={deal.id}>
                  <td className="px-5 py-4">
                    <Link
                      className="font-semibold text-slate-900 hover:underline"
                      href={`/deals/${deal.id}`}
                    >
                      {deal.title}
                    </Link>
                    <p className="mt-1 text-xs text-slate-500">
                      {deal.company?.name ??
                        (deal.contact
                          ? `${deal.contact.firstName} ${deal.contact.lastName}`
                          : "No company or contact")}
                    </p>
                  </td>
                  <td className="px-5 py-4 text-slate-700">
                    {display(deal.stage)}
                  </td>
                  <td className="px-5 py-4 font-medium text-slate-900">
                    {formatCurrency(deal.value)}
                  </td>
                  <td className="px-5 py-4">
                    <Link
                      className="text-slate-700 hover:underline"
                      href={`/leads/${deal.lead.id}`}
                    >
                      {deal.lead.name}
                    </Link>
                  </td>
                  <td className="px-5 py-4 text-slate-700">
                    {deal.owner.firstName} {deal.owner.lastName}
                  </td>
                  <td className="px-5 py-4 text-slate-700">
                    {deal.expectedCloseDate
                      ? new Date(deal.expectedCloseDate).toLocaleDateString()
                      : "Not set"}
                  </td>
                </tr>
              ))}
              {!isLoading && results.data.length === 0 && (
                <tr>
                  <td
                    className="px-5 py-10 text-center text-slate-500"
                    colSpan={6}
                  >
                    No deals match these filters.
                  </td>
                </tr>
              )}
              {isLoading && (
                <tr>
                  <td
                    className="px-5 py-10 text-center text-slate-500"
                    colSpan={6}
                  >
                    Loading deals...
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-5 py-4">
          <p className="text-sm text-slate-600">
            {results.meta.total} {results.meta.total === 1 ? "deal" : "deals"}
          </p>
          <div className="flex gap-2">
            <button
              className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 disabled:opacity-50"
              disabled={page <= 1 || isLoading}
              onClick={() => {
                setIsLoading(true);
                setError("");
                setPage((current) => current - 1);
              }}
              type="button"
            >
              Previous
            </button>
            <span className="px-2 py-2 text-sm text-slate-600">
              Page {page} of {Math.max(results.meta.totalPages, 1)}
            </span>
            <button
              className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 disabled:opacity-50"
              disabled={page >= results.meta.totalPages || isLoading}
              onClick={() => {
                setIsLoading(true);
                setError("");
                setPage((current) => current + 1);
              }}
              type="button"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

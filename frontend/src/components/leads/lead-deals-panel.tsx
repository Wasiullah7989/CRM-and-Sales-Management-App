"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getDeals, type DealSummary } from "../../lib/deals";

function display(value: string) {
  return value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function LeadDealsPanel({ leadId }: { leadId: string }) {
  const [deals, setDeals] = useState<DealSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const query = new URLSearchParams({
      leadId,
      page: "1",
      pageSize: "100",
    });
    getDeals(query)
      .then((response) => {
        if (active) setDeals(response.data);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load deals for this lead.",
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

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">
          Deals for this lead
        </h2>
        <Link
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
          href={`/deals/new?leadId=${leadId}`}
        >
          Create deal
        </Link>
      </div>
      {error && (
        <p
          className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {error}
        </p>
      )}
      {isLoading ? (
        <p className="text-sm text-slate-600">Loading deals...</p>
      ) : deals.length ? (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          {deals.map((deal) => (
            <li
              className="flex flex-wrap items-center justify-between gap-3 p-4"
              key={deal.id}
            >
              <div>
                <Link
                  className="font-medium text-slate-900 hover:underline"
                  href={`/deals/${deal.id}`}
                >
                  {deal.title}
                </Link>
                <p className="mt-1 text-sm text-slate-500">
                  {display(deal.stage)} |{" "}
                  {Number(deal.value).toLocaleString(undefined, {
                    style: "currency",
                    currency: "USD",
                  })}
                </p>
              </div>
              <span className="text-sm text-slate-600">
                {deal.company?.name ??
                  (deal.contact
                    ? `${deal.contact.firstName} ${deal.contact.lastName}`
                    : "No company or contact")}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No deals are linked to this lead yet.
        </p>
      )}
    </section>
  );
}

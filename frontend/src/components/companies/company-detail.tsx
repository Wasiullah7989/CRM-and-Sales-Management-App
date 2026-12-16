"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  deleteCompany,
  getCompany,
  type CompanyDetail as CompanyRecord,
} from "../../lib/organizations";

function display(value: string) {
  return value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function CompanyDetail({ companyId }: { companyId: string }) {
  const router = useRouter();
  const [company, setCompany] = useState<CompanyRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getCompany(companyId)
      .then((record) => {
        if (active) setCompany(record);
      })
      .catch((requestError: unknown) => {
        if (active)
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load company.",
          );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [companyId]);

  async function handleDelete() {
    if (
      !window.confirm(
        `Delete "${company?.name}"? Its contacts, leads, and deals will remain, but the company link will be removed.`,
      )
    )
      return;
    setError("");
    setIsDeleting(true);
    try {
      await deleteCompany(companyId);
      router.push("/companies");
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to delete company.",
      );
      setIsDeleting(false);
    }
  }

  if (isLoading)
    return <p className="text-sm text-slate-600">Loading company...</p>;
  if (!company)
    return (
      <section>
        <p
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {error || "Company not found."}
        </p>
        <Link className="mt-4 inline-block text-sm underline" href="/companies">
          Back to companies
        </Link>
      </section>
    );

  return (
    <section>
      <Link
        className="text-sm font-medium text-slate-600 hover:text-slate-950"
        href="/companies"
      >
        Back to companies
      </Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">Company</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-950">
            {company.name}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {company.industry ?? "Industry not specified"}
            {company.website ? (
              <>
                {" | "}
                <a
                  className="underline"
                  href={company.website}
                  rel="noreferrer"
                  target="_blank"
                >
                  {company.website}
                </a>
              </>
            ) : (
              ""
            )}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Owner: {company.owner.firstName} {company.owner.lastName}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            href={`/companies/${company.id}/edit`}
          >
            Edit
          </Link>
          <button
            className="rounded-md border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
            disabled={isDeleting}
            onClick={handleDelete}
            type="button"
          >
            {isDeleting ? "Deleting..." : "Delete"}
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

      <div className="mt-7 grid gap-5 xl:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 p-4">
            <h2 className="font-semibold text-slate-900">
              Contacts{" "}
              <span className="text-sm font-normal text-slate-500">
                ({company.contacts.length})
              </span>
            </h2>
            <Link
              className="text-sm font-medium text-slate-700 hover:underline"
              href={`/contacts/new?companyId=${company.id}`}
            >
              Add contact
            </Link>
          </div>
          {company.contacts.length ? (
            <ul className="divide-y divide-slate-100">
              {company.contacts.map((contact) => (
                <li className="p-4" key={contact.id}>
                  <Link
                    className="font-medium text-slate-900 hover:underline"
                    href={`/contacts/${contact.id}`}
                  >
                    {contact.firstName} {contact.lastName}
                  </Link>
                  <p className="mt-1 text-sm text-slate-500">
                    {contact.email ?? contact.phone ?? "No contact details"}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-4 text-sm text-slate-500">
              No contacts linked to this company yet.
            </p>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 p-4">
            <h2 className="font-semibold text-slate-900">
              Leads{" "}
              <span className="text-sm font-normal text-slate-500">
                ({company.leads.length})
              </span>
            </h2>
          </div>
          {company.leads.length ? (
            <ul className="divide-y divide-slate-100">
              {company.leads.map((lead) => (
                <li className="p-4" key={lead.id}>
                  <Link
                    className="font-medium text-slate-900 hover:underline"
                    href={`/leads/${lead.id}`}
                  >
                    {lead.name}
                  </Link>
                  <p className="mt-1 text-sm text-slate-500">
                    {display(lead.status)} | {display(lead.priority)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-4 text-sm text-slate-500">
              No leads linked to this company yet.
            </p>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 p-4">
            <h2 className="font-semibold text-slate-900">
              Deals{" "}
              <span className="text-sm font-normal text-slate-500">
                ({company.deals.length})
              </span>
            </h2>
          </div>
          {company.deals.length ? (
            <ul className="divide-y divide-slate-100">
              {company.deals.map((deal) => (
                <li className="p-4" key={deal.id}>
                  <p className="font-medium text-slate-900">{deal.title}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {display(deal.stage)} |{" "}
                    {Number(deal.value).toLocaleString(undefined, {
                      style: "currency",
                      currency: "USD",
                    })}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-4 text-sm text-slate-500">
              No deals linked to this company yet.
            </p>
          )}
        </section>
      </div>
    </section>
  );
}

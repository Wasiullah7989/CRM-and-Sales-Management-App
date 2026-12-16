"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  deleteContact,
  getContact,
  type ContactDetail as ContactRecord,
} from "../../lib/organizations";

function display(value: string) {
  return value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function ContactDetail({ contactId }: { contactId: string }) {
  const router = useRouter();
  const [contact, setContact] = useState<ContactRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getContact(contactId)
      .then((record) => {
        if (active) setContact(record);
      })
      .catch((requestError: unknown) => {
        if (active)
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load contact.",
          );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [contactId]);

  async function handleDelete() {
    if (
      !window.confirm(
        `Delete ${contact?.firstName} ${contact?.lastName}? Linked leads and deals will remain, but the contact link will be removed. Contacts with tasks cannot be deleted.`,
      )
    )
      return;
    setError("");
    setIsDeleting(true);
    try {
      await deleteContact(contactId);
      router.push("/contacts");
      router.refresh();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to delete contact.",
      );
      setIsDeleting(false);
    }
  }

  if (isLoading)
    return <p className="text-sm text-slate-600">Loading contact...</p>;
  if (!contact)
    return (
      <section>
        <p
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {error || "Contact not found."}
        </p>
        <Link className="mt-4 inline-block text-sm underline" href="/contacts">
          Back to contacts
        </Link>
      </section>
    );

  return (
    <section>
      <Link
        className="text-sm font-medium text-slate-600 hover:text-slate-950"
        href="/contacts"
      >
        Back to contacts
      </Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-500">Contact</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-950">
            {contact.firstName} {contact.lastName}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {contact.email ?? "No email address"}
            {contact.phone ? ` | ${contact.phone}` : ""}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Company:{" "}
            {contact.company ? (
              <Link
                className="font-medium underline"
                href={`/companies/${contact.company.id}`}
              >
                {contact.company.name}
              </Link>
            ) : (
              "None"
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            href={`/contacts/${contact.id}/edit`}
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

      <div className="mt-7 grid gap-5 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 p-4">
            <h2 className="font-semibold text-slate-900">
              Related leads{" "}
              <span className="text-sm font-normal text-slate-500">
                ({contact.leads.length})
              </span>
            </h2>
          </div>
          {contact.leads.length ? (
            <ul className="divide-y divide-slate-100">
              {contact.leads.map((lead) => (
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
              No leads linked to this contact.
            </p>
          )}
        </section>
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 p-4">
            <h2 className="font-semibold text-slate-900">
              Related deals{" "}
              <span className="text-sm font-normal text-slate-500">
                ({contact.deals.length})
              </span>
            </h2>
          </div>
          {contact.deals.length ? (
            <ul className="divide-y divide-slate-100">
              {contact.deals.map((deal) => (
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
              No deals linked to this contact.
            </p>
          )}
        </section>
      </div>
    </section>
  );
}

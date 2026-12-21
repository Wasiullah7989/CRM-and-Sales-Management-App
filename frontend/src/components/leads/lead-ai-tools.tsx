"use client";

import { useState } from "react";
import {
  generateLeadEmailDraft,
  generateLeadSummary,
  type LeadEmailDraft,
} from "../../lib/ai";

const buttonClass =
  "rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60";
const fieldClass =
  "mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200";

export function LeadAiTools({ leadId }: { leadId: string }) {
  const [summary, setSummary] = useState("");
  const [summaryError, setSummaryError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [copyError, setCopyError] = useState("");
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false);
  const [isDraftingEmail, setIsDraftingEmail] = useState(false);
  const [draft, setDraft] = useState<LeadEmailDraft | null>(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [copied, setCopied] = useState(false);

  async function handleGenerateSummary() {
    setSummaryError("");
    setIsGeneratingSummary(true);
    try {
      const result = await generateLeadSummary(leadId);
      setSummary(result.summary);
    } catch (requestError) {
      setSummaryError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to generate a lead summary.",
      );
    } finally {
      setIsGeneratingSummary(false);
    }
  }

  async function handleDraftEmail() {
    setEmailError("");
    setIsDraftingEmail(true);
    try {
      const result = await generateLeadEmailDraft(leadId);
      setDraft(result);
      setSubject(result.subject);
      setBody(result.body);
      setCopied(false);
      setCopyError("");
    } catch (requestError) {
      setEmailError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to draft an email.",
      );
    } finally {
      setIsDraftingEmail(false);
    }
  }

  async function copyDraft() {
    setCopyError("");
    setCopied(false);
    try {
      await navigator.clipboard.writeText(
        `Subject: ${subject.trim()}\n\n${body.trim()}`,
      );
      setCopied(true);
    } catch {
      setCopyError("Copy failed. You can still select and copy the draft.");
    }
  }

  return (
    <>
      <section className="mt-5 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-950">
              AI lead assistance
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Email addresses and phone numbers are redacted before processing.
              Generated content is not saved to CRM.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              className={buttonClass}
              disabled={isGeneratingSummary}
              onClick={handleGenerateSummary}
              type="button"
            >
              {isGeneratingSummary
                ? "Generating..."
                : summary
                  ? "Regenerate Summary"
                  : "Generate Summary"}
            </button>
            <button
              className={buttonClass}
              disabled={isDraftingEmail}
              onClick={handleDraftEmail}
              type="button"
            >
              {isDraftingEmail ? "Drafting..." : "Draft Email"}
            </button>
          </div>
        </div>

        {summaryError ? (
          <p className="mt-4 text-sm text-red-700" role="alert">
            {summaryError}
          </p>
        ) : null}
        {summary ? (
          <div
            aria-live="polite"
            className="mt-4 rounded-lg bg-slate-50 p-4 text-sm leading-6 text-slate-800"
          >
            <h3 className="font-semibold text-slate-900">Lead summary</h3>
            <p className="mt-2 whitespace-pre-wrap">{summary}</p>
          </div>
        ) : null}
        {emailError ? (
          <p className="mt-4 text-sm text-red-700" role="alert">
            {emailError}
          </p>
        ) : null}
      </section>

      {draft ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <section
            aria-labelledby="lead-email-draft-title"
            aria-modal="true"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl"
            role="dialog"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  className="text-xl font-semibold text-slate-950"
                  id="lead-email-draft-title"
                >
                  Draft email
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Edit the draft before copying it. Nothing is sent or saved.
                </p>
              </div>
              <button
                aria-label="Close email draft"
                className="rounded-md px-2 py-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                onClick={() => setDraft(null)}
                type="button"
              >
                Close
              </button>
            </div>

            <label className="mt-5 block text-sm font-medium text-slate-700">
              Subject
              <input
                className={fieldClass}
                maxLength={300}
                onChange={(event) => {
                  setSubject(event.target.value);
                  setCopied(false);
                }}
                value={subject}
              />
            </label>
            <label className="mt-4 block text-sm font-medium text-slate-700">
              Body
              <textarea
                className={`${fieldClass} min-h-56`}
                maxLength={10000}
                onChange={(event) => {
                  setBody(event.target.value);
                  setCopied(false);
                }}
                value={body}
              />
            </label>

            {copyError ? (
              <p className="mt-3 text-sm text-red-700" role="alert">
                {copyError}
              </p>
            ) : null}
            {copied ? (
              <p className="mt-3 text-sm text-green-700" role="status">
                Draft copied to clipboard.
              </p>
            ) : null}

            <div className="mt-5 flex justify-end gap-2">
              <button
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                onClick={() => setDraft(null)}
                type="button"
              >
                Close
              </button>
              <button className={buttonClass} onClick={copyDraft} type="button">
                Copy
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}

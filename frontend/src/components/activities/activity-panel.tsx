"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  createActivity,
  getActivities,
  type Activity,
} from "../../lib/activities";

export function ActivityPanel({
  leadId,
  dealId,
}: {
  leadId?: string;
  dealId?: string;
}) {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const query = new URLSearchParams();
    if (leadId) query.set("leadId", leadId);
    if (dealId) query.set("dealId", dealId);
    getActivities(query)
      .then((records) => {
        if (active) setActivities(records);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load activity notes.",
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dealId, leadId]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSaving(true);
    const form = event.currentTarget;
    const formData = new FormData(form);
    try {
      const activity = await createActivity({
        note: String(formData.get("note") ?? "").trim(),
        ...(leadId ? { leadId } : { dealId }),
      });
      setActivities((current) => [activity, ...current]);
      form.reset();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to save activity note.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <form
        className="rounded-xl border border-slate-200 bg-white p-5"
        onSubmit={handleSubmit}
      >
        <label
          className="block text-sm font-medium text-slate-700"
          htmlFor="activity-note"
        >
          Add a note
          <textarea
            className="mt-1.5 min-h-28 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
            id="activity-note"
            maxLength={10000}
            name="note"
            required
          />
        </label>
        {error && (
          <p className="mt-3 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}
        <div className="mt-3 flex justify-end">
          <button
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60"
            disabled={isSaving}
            type="submit"
          >
            {isSaving ? "Saving..." : "Add note"}
          </button>
        </div>
      </form>

      <section aria-label="Activity notes">
        <h2 className="mb-3 text-base font-semibold text-slate-900">
          Recent notes
        </h2>
        {isLoading ? (
          <p className="text-sm text-slate-600">Loading notes...</p>
        ) : activities.length ? (
          <ul className="space-y-3">
            {activities.map((activity) => (
              <li
                className="rounded-xl border border-slate-200 bg-white p-5"
                key={activity.id}
              >
                <p className="whitespace-pre-wrap text-sm text-slate-800">
                  {activity.note}
                </p>
                <p className="mt-3 text-xs text-slate-500">
                  {activity.author.firstName} {activity.author.lastName} |{" "}
                  {new Date(activity.createdAt).toLocaleString()}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">
            No notes have been added.
          </p>
        )}
      </section>
    </div>
  );
}

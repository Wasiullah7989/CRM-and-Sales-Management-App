"use client";

import Link from "next/link";
import { taskStatuses, type Task, type TaskStatus } from "../../lib/tasks";

function display(value: string) {
  return value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function TaskList({
  tasks,
  updatingTaskId,
  onStatusChange,
}: {
  tasks: Task[];
  updatingTaskId?: string;
  onStatusChange: (taskId: string, status: TaskStatus) => void;
}) {
  if (!tasks.length) {
    return (
      <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
        No tasks match these filters.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
      {tasks.map((task) => {
        return (
          <li
            className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
            key={task.id}
          >
            <div className="min-w-0">
              <p className="font-medium text-slate-900">{task.title}</p>
              {task.description && (
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
                  {task.description}
                </p>
              )}
              <p className="mt-1 flex flex-wrap gap-x-2 text-xs text-slate-500">
                <span>
                  Due {new Date(task.dueAt).toLocaleString()}
                </span>
                <span>
                  Assigned to {task.assignee.firstName} {task.assignee.lastName}
                </span>
              </p>
              <div className="mt-2 flex flex-wrap gap-3 text-sm">
                {task.lead && (
                  <Link className="text-slate-700 underline" href={`/leads/${task.lead.id}`}>
                    Lead: {task.lead.name}
                  </Link>
                )}
                {task.contact && (
                  <Link className="text-slate-700 underline" href={`/contacts/${task.contact.id}`}>
                    Contact: {task.contact.firstName} {task.contact.lastName}
                  </Link>
                )}
                {task.deal && (
                  <Link className="text-slate-700 underline" href={`/deals/${task.deal.id}`}>
                    Deal: {task.deal.title}
                  </Link>
                )}
              </div>
            </div>
            <label className="shrink-0 text-sm font-medium text-slate-700">
              <span className="sr-only">Status for {task.title}</span>
              <select
                className="rounded-md border border-slate-300 bg-white px-3 py-2"
                disabled={updatingTaskId === task.id}
                onChange={(event) => {
                  const status = taskStatuses.find(
                    (candidate) => candidate === event.target.value,
                  );
                  if (status) onStatusChange(task.id, status);
                }}
                value={task.status}
              >
                {taskStatuses.map((status) => (
                  <option key={status} value={status}>
                    {display(status)}
                  </option>
                ))}
              </select>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

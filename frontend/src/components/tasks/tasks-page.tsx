"use client";

import { useCallback, useEffect, useState } from "react";
import { apiRequest, type AuthUser } from "../../lib/api";
import { getUsers, type UserSummary } from "../../lib/leads";
import {
  getTasks,
  updateTask,
  taskStatuses,
  type TaskPage,
  type TaskStatus,
} from "../../lib/tasks";
import { TaskForm } from "./task-form";
import { TaskList } from "./task-list";

function display(value: string) {
  return value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function makeTaskQuery(
  page: number,
  status: string,
  dueWindow: string,
  assigneeId: string,
): URLSearchParams {
  const query = new URLSearchParams({
    page: String(page),
    pageSize: "20",
    sortBy: "dueAt",
    sortOrder: "asc",
  });
  if (status) query.set("status", status);
  if (dueWindow) query.set("dueWindow", dueWindow);
  if (assigneeId) query.set("assigneeId", assigneeId);
  return query;
}

export function TasksPage() {
  const [results, setResults] = useState<TaskPage>({
    data: [],
    meta: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
  });
  const [user, setUser] = useState<AuthUser | null>(null);
  const [owners, setOwners] = useState<UserSummary[]>([]);
  const [status, setStatus] = useState("");
  const [dueWindow, setDueWindow] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [updatingTaskId, setUpdatingTaskId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadSession() {
      try {
        const currentUser = await apiRequest<AuthUser>("/auth/me");
        const users =
          currentUser.role === "ADMIN" ? await getUsers() : [];
        if (active) {
          setUser(currentUser);
          if (currentUser.role === "ADMIN") {
            setOwners(
              users.filter(
                (candidate) =>
                  candidate.role === "SALES_REP" && candidate.isActive,
              ),
            );
          }
        }
      } catch (requestError) {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to verify your session.",
          );
        }
      }
    }
    void loadSession();
    return () => {
      active = false;
    };
  }, []);

  const loadTasks = useCallback(async () => {
    const response = await getTasks(
      makeTaskQuery(page, status, dueWindow, assigneeId),
    );
    setResults(response);
  }, [assigneeId, dueWindow, page, status]);

  useEffect(() => {
    let active = true;
    getTasks(makeTaskQuery(page, status, dueWindow, assigneeId))
      .then((response) => {
        if (active) setResults(response);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load tasks.",
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [assigneeId, dueWindow, page, status]);

  function applyFilters(change: () => void, resetPage = true) {
    setError("");
    setIsLoading(true);
    if (resetPage) setPage(1);
    change();
  }

  async function handleStatusChange(taskId: string, nextStatus: TaskStatus) {
    setError("");
    setUpdatingTaskId(taskId);
    try {
      await updateTask(taskId, { status: nextStatus });
      await loadTasks();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to update task.",
      );
    } finally {
      setUpdatingTaskId("");
    }
  }

  return (
    <section>
      <div>
        <p className="text-sm font-medium text-slate-500">Sales workflow</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-950">
          Tasks
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Track follow-ups by status and due date.
        </p>
      </div>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(20rem,1fr)]">
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-4">
            <label className="text-sm font-medium text-slate-700">
              Due date
              <select
                className="mt-1.5 block rounded-md border border-slate-300 bg-white px-3 py-2.5"
                onChange={(event) =>
                  applyFilters(() => {
                    setDueWindow(event.target.value);
                    if (event.target.value) setStatus("PENDING");
                  })
                }
                value={dueWindow}
              >
                <option value="">All due dates</option>
                <option value="upcoming">Upcoming</option>
                <option value="overdue">Overdue</option>
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">
              Status
              <select
                className="mt-1.5 block rounded-md border border-slate-300 bg-white px-3 py-2.5"
                onChange={(event) =>
                  applyFilters(() => setStatus(event.target.value))
                }
                value={status}
              >
                <option value="">All statuses</option>
                {taskStatuses.map((taskStatus) => (
                  <option
                    disabled={Boolean(dueWindow) && taskStatus !== "PENDING"}
                    key={taskStatus}
                    value={taskStatus}
                  >
                    {display(taskStatus)}
                  </option>
                ))}
              </select>
            </label>
            {user?.role === "ADMIN" && (
              <label className="text-sm font-medium text-slate-700">
                Assignee
                <select
                  className="mt-1.5 block rounded-md border border-slate-300 bg-white px-3 py-2.5"
                  onChange={(event) =>
                    applyFilters(() => setAssigneeId(event.target.value))
                  }
                  value={assigneeId}
                >
                  <option value="">All representatives</option>
                  {owners.map((owner) => (
                    <option key={owner.id} value={owner.id}>
                      {owner.firstName} {owner.lastName}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {error && (
            <p
              className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              role="alert"
            >
              {error}
            </p>
          )}
          {isLoading ? (
            <p className="text-sm text-slate-600">Loading tasks...</p>
          ) : (
            <TaskList
              onStatusChange={handleStatusChange}
              tasks={results.data}
              updatingTaskId={updatingTaskId}
            />
          )}
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-600">
              {results.meta.total}{" "}
              {results.meta.total === 1 ? "task" : "tasks"}
            </p>
            <div className="flex items-center gap-2">
              <button
                className="rounded-md border border-slate-300 px-3 py-2 text-sm disabled:opacity-50"
                disabled={page <= 1 || isLoading}
                onClick={() =>
                  applyFilters(
                    () => setPage((current) => current - 1),
                    false,
                  )
                }
                type="button"
              >
                Previous
              </button>
              <span className="text-sm text-slate-600">
                Page {page} of {Math.max(results.meta.totalPages, 1)}
              </span>
              <button
                className="rounded-md border border-slate-300 px-3 py-2 text-sm disabled:opacity-50"
                disabled={page >= results.meta.totalPages || isLoading}
                onClick={() =>
                  applyFilters(
                    () => setPage((current) => current + 1),
                    false,
                  )
                }
                type="button"
              >
                Next
              </button>
            </div>
          </div>
        </div>
        <TaskForm
          onCreated={() => {
            setIsLoading(true);
            if (page !== 1) setPage(1);
            else void loadTasks();
          }}
        />
      </div>
    </section>
  );
}

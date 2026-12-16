"use client";

import { useEffect, useState } from "react";
import {
  getTasks,
  updateTask,
  type Task,
  type TaskStatus,
} from "../../lib/tasks";
import { TaskForm } from "./task-form";
import { TaskList } from "./task-list";

export function TaskPanel({
  leadId,
  contactId,
  dealId,
}: {
  leadId?: string;
  contactId?: string;
  dealId?: string;
}) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [updatingTaskId, setUpdatingTaskId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const query = new URLSearchParams({ page: "1", pageSize: "100" });
    if (leadId) query.set("leadId", leadId);
    if (contactId) query.set("contactId", contactId);
    if (dealId) query.set("dealId", dealId);
    getTasks(query)
      .then((result) => {
        if (active) setTasks(result.data);
      })
      .catch((requestError: unknown) => {
        if (active)
          setError(
            requestError instanceof Error
              ? requestError.message
              : "Unable to load tasks.",
          );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [contactId, dealId, leadId]);

  async function handleStatusChange(taskId: string, status: TaskStatus) {
    setError("");
    setUpdatingTaskId(taskId);
    try {
      const updated = await updateTask(taskId, { status });
      setTasks((current) =>
        current.map((task) => (task.id === taskId ? updated : task)),
      );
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

  function handleCreated(task: Task) {
    setTasks((current) =>
      [task, ...current].sort(
        (left, right) =>
          new Date(left.dueAt).getTime() - new Date(right.dueAt).getTime(),
      ),
    );
  }

  return (
    <div className="space-y-5">
      <TaskForm
        initialContactId={contactId}
        initialDealId={dealId}
        initialLeadId={leadId}
        onCreated={handleCreated}
      />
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
          tasks={tasks}
          updatingTaskId={updatingTaskId}
        />
      )}
    </div>
  );
}

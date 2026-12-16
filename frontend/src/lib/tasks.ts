import { apiRequest } from "./api";

export const taskStatuses = ["PENDING", "COMPLETED", "CANCELLED"] as const;
export type TaskStatus = (typeof taskStatuses)[number];

export type Task = {
  id: string;
  title: string;
  description: string | null;
  dueAt: string;
  status: TaskStatus;
  assigneeId: string;
  leadId: string | null;
  contactId: string | null;
  dealId: string | null;
  createdAt: string;
  updatedAt: string;
  assignee: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: "ADMIN" | "SALES_REP";
    isActive: boolean;
  };
  lead: { id: string; name: string } | null;
  contact: { id: string; firstName: string; lastName: string } | null;
  deal: { id: string; title: string } | null;
};

export type TaskPage = {
  data: Task[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
};

export type TaskPayload = {
  title: string;
  description?: string | null;
  dueAt: string;
  assigneeId?: string;
  leadId?: string;
  contactId?: string;
  dealId?: string;
};

export function getTasks(
  query = new URLSearchParams(),
): Promise<TaskPage> {
  const search = query.toString();
  return apiRequest<TaskPage>(`/tasks${search ? `?${search}` : ""}`);
}

export function createTask(payload: TaskPayload): Promise<Task> {
  return apiRequest<Task>("/tasks", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateTask(
  id: string,
  payload: { title?: string; description?: string | null; dueAt?: string; status?: TaskStatus },
): Promise<Task> {
  return apiRequest<Task>(`/tasks/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

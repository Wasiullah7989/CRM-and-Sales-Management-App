import { apiRequest } from "./api";

export type Activity = {
  id: string;
  note: string;
  authorId: string;
  leadId: string | null;
  dealId: string | null;
  createdAt: string;
  author: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: "ADMIN" | "SALES_REP";
  };
};

export function getActivities(query: URLSearchParams): Promise<Activity[]> {
  const search = query.toString();
  return apiRequest<Activity[]>(`/activities${search ? `?${search}` : ""}`);
}

export function createActivity(payload: {
  note: string;
  leadId?: string;
  dealId?: string;
}): Promise<Activity> {
  return apiRequest<Activity>("/activities", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

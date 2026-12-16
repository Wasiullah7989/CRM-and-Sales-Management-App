import { apiRequest } from "./api";
import type { Company, ContactSummary } from "./organizations";

export const leadStatuses = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "CONVERTED",
  "LOST",
] as const;

export const leadSources = [
  "WEBSITE",
  "REFERRAL",
  "SOCIAL_MEDIA",
  "OTHER",
] as const;

export const leadPriorities = ["LOW", "MEDIUM", "HIGH"] as const;

export type LeadStatus = (typeof leadStatuses)[number];
export type LeadSource = (typeof leadSources)[number];
export type LeadPriority = (typeof leadPriorities)[number];

export type LeadOwner = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: "ADMIN" | "SALES_REP";
  isActive: boolean;
};

export type Lead = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  source: LeadSource;
  status: LeadStatus;
  priority: LeadPriority;
  notes: string | null;
  ownerId: string;
  companyId: string | null;
  contactId: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  owner: LeadOwner;
  company: Pick<Company, "id" | "name" | "website" | "industry"> | null;
  contact: Pick<
    ContactSummary,
    "id" | "firstName" | "lastName" | "email" | "phone" | "companyId"
  > | null;
};

export type LeadListResponse = {
  data: Lead[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
};

export type LeadPayload = {
  name: string;
  email?: string | null;
  phone?: string | null;
  source: LeadSource;
  status: LeadStatus;
  priority: LeadPriority;
  notes?: string | null;
  companyId?: string | null;
  contactId?: string | null;
  ownerId?: string;
};

export type UserSummary = LeadOwner & {
  createdAt: string;
  updatedAt: string;
};

export function getLeads(query: URLSearchParams): Promise<LeadListResponse> {
  const search = query.toString();
  return apiRequest<LeadListResponse>(`/leads${search ? `?${search}` : ""}`);
}

export function getLead(id: string): Promise<Lead> {
  return apiRequest<Lead>(`/leads/${id}`);
}

export function getUsers(): Promise<UserSummary[]> {
  return apiRequest<UserSummary[]>("/users");
}

export function saveLead(payload: LeadPayload, id?: string): Promise<Lead> {
  return apiRequest<Lead>(id ? `/leads/${id}` : "/leads", {
    method: id ? "PATCH" : "POST",
    body: JSON.stringify(payload),
  });
}

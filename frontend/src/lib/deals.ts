import { apiRequest } from "./api";
import type { Company, ContactSummary } from "./organizations";
import type { Lead } from "./leads";

export const dealStages = [
  "NEW_OPPORTUNITY",
  "IN_DISCUSSION",
  "PROPOSAL",
  "NEGOTIATION",
  "WON",
  "LOST",
] as const;

export type DealStage = (typeof dealStages)[number];

export type DealOwner = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: "ADMIN" | "SALES_REP";
  isActive: boolean;
};

export type DealStageChange = {
  id: string;
  fromStage: DealStage | null;
  toStage: DealStage;
  changedAt: string;
  changedBy: DealOwner;
};

export type Deal = {
  id: string;
  title: string;
  value: string | number;
  expectedCloseDate: string | null;
  stage: DealStage;
  ownerId: string;
  leadId: string;
  companyId: string | null;
  contactId: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  owner: DealOwner;
  lead: Pick<Lead, "id" | "name" | "status">;
  company: Pick<Company, "id" | "name"> | null;
  contact: Pick<ContactSummary, "id" | "firstName" | "lastName" | "companyId"> | null;
  stageHistory: DealStageChange[];
};

export type DealSummary = Omit<Deal, "stageHistory">;

export type DealPage = {
  data: DealSummary[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
};

export type DealPayload = {
  title: string;
  value: number;
  expectedCloseDate?: string | null;
  leadId: string;
  companyId?: string | null;
  contactId?: string | null;
  ownerId?: string;
};

export function getDeals(
  query = new URLSearchParams(),
): Promise<DealPage> {
  const search = query.toString();
  return apiRequest<DealPage>(`/deals${search ? `?${search}` : ""}`);
}

export function getDeal(id: string): Promise<Deal> {
  return apiRequest<Deal>(`/deals/${id}`);
}

export function saveDeal(payload: DealPayload, id?: string): Promise<Deal> {
  return apiRequest<Deal>(id ? `/deals/${id}` : "/deals", {
    method: id ? "PATCH" : "POST",
    body: JSON.stringify(payload),
  });
}

export function changeDealStage(id: string, stage: DealStage): Promise<Deal> {
  return apiRequest<Deal>(`/deals/${id}/stage`, {
    method: "PATCH",
    body: JSON.stringify({ stage }),
  });
}

export function archiveDeal(id: string): Promise<Deal> {
  return apiRequest<Deal>(`/deals/${id}/archive`, { method: "PATCH" });
}

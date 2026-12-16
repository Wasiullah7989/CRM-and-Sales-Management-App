import { apiRequest } from "./api";
import type { LeadStatus } from "./leads";

export type DashboardDateRange = {
  from: string;
  to: string;
};

export type DashboardRepSummary = {
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    isActive: boolean;
  };
  leads: {
    total: number;
    byStatus: Record<LeadStatus, number>;
  };
  deals: {
    openCount: number;
    openPipelineValue: number;
    wonValueInRange: number;
  };
  tasks: {
    pendingCount: number;
    overdueCount: number;
  };
};

export type DashboardData = {
  dateRange: DashboardDateRange;
  leads: {
    total: number;
    byStatus: Record<LeadStatus, number>;
  };
  deals: {
    openCount: number;
    openPipelineValue: number;
    wonValueInRange: number;
  };
  tasks: {
    pendingCount: number;
    overdueCount: number;
  };
  perRep?: DashboardRepSummary[];
};

export function getDashboard(
  range?: DashboardDateRange,
): Promise<DashboardData> {
  const query = new URLSearchParams();
  if (range) {
    query.set("from", range.from);
    query.set("to", range.to);
  }
  const search = query.toString();
  return apiRequest<DashboardData>(`/dashboard${search ? `?${search}` : ""}`);
}

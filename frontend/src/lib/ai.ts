import { apiRequest } from "./api";

export type LeadEmailDraft = {
  subject: string;
  body: string;
};

export function generateLeadSummary(
  leadId: string,
): Promise<{ summary: string }> {
  return apiRequest<{ summary: string }>(`/leads/${leadId}/ai/summary`, {
    method: "POST",
  });
}

export function generateLeadEmailDraft(
  leadId: string,
): Promise<LeadEmailDraft> {
  return apiRequest<LeadEmailDraft>(`/leads/${leadId}/ai/email-draft`, {
    method: "POST",
  });
}

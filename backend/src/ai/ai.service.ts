import {
  BadGatewayException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '../generated/prisma/client.js';
import type { AuthUser } from '../auth/auth-user.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CompatibleLlmProvider } from './compatible-llm.provider.js';

const recentActivityLimit = 5;
const leadNotesLimit = 5000;
const activityNoteLimit = 1000;

const leadAiContextSelect = {
  name: true,
  source: true,
  status: true,
  priority: true,
  notes: true,
  company: { select: { name: true } },
  activities: {
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: recentActivityLimit,
    select: { note: true },
  },
} satisfies Prisma.LeadSelect;

type LeadAiRecord = Prisma.LeadGetPayload<{
  select: typeof leadAiContextSelect;
}>;

export type LeadAiContext = {
  name: string;
  companyName: string | null;
  status: string;
  source: string;
  priority: string;
  notes: string | null;
  recentActivities: string[];
};

const emailPattern = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const phonePattern = /(?<![\w])\+?\d[\d(). -]{5,}\d(?!\w)/g;
const isoDatePattern = /^\d{4}-\d{2}-\d{2}$/;

export function redactEmailAndPhone(text: string): string {
  return text
    .replace(emailPattern, '[REDACTED_EMAIL]')
    .replace(phonePattern, (candidate) => {
      const trimmed = candidate.trim();
      const digitCount = trimmed.replace(/\D/g, '').length;
      if (isoDatePattern.test(trimmed) || digitCount < 7 || digitCount > 15) {
        return candidate;
      }
      return '[REDACTED_PHONE]';
    });
}

function boundedRedactedText(
  value: string | null,
  maxLength: number,
): string | null {
  if (!value) return null;
  const redacted = redactEmailAndPhone(value).trim().slice(0, maxLength);
  return redacted || null;
}

@Injectable()
export class AiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly llmProvider: CompatibleLlmProvider,
  ) {}

  async generateSummary(
    leadId: string,
    user: AuthUser,
  ): Promise<{ summary: string }> {
    const context = await this.getLeadContext(leadId, user);
    const summary = (await this.llmProvider.generateSummary(context)).trim();
    if (!summary) {
      throw new BadGatewayException(
        'The AI provider returned an empty summary. Please try again.',
      );
    }
    return { summary };
  }

  async generateEmailDraft(
    leadId: string,
    user: AuthUser,
  ): Promise<{ subject: string; body: string }> {
    const context = await this.getLeadContext(leadId, user);
    const response = await this.llmProvider.generateEmailDraft(context);

    let parsed: unknown;
    try {
      parsed = JSON.parse(response);
    } catch {
      throw new BadGatewayException(
        'The AI provider returned an invalid email draft. Please try again.',
      );
    }

    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      !('subject' in parsed) ||
      !('body' in parsed) ||
      typeof parsed.subject !== 'string' ||
      typeof parsed.body !== 'string' ||
      !parsed.subject.trim() ||
      !parsed.body.trim()
    ) {
      throw new BadGatewayException(
        'The AI provider returned an invalid email draft. Please try again.',
      );
    }

    return { subject: parsed.subject.trim(), body: parsed.body.trim() };
  }

  private async getLeadContext(
    leadId: string,
    user: AuthUser,
  ): Promise<LeadAiContext> {
    const where: Prisma.LeadWhereInput = {
      id: leadId,
      archivedAt: null,
      ...(user.role === Role.SALES_REP ? { ownerId: user.id } : {}),
    };
    const lead: LeadAiRecord | null = await this.prisma.lead.findFirst({
      where,
      select: leadAiContextSelect,
    });
    if (!lead) throw new NotFoundException('Lead not found.');

    return {
      name: boundedRedactedText(lead.name, 200) ?? '',
      companyName: boundedRedactedText(lead.company?.name ?? null, 200),
      status: lead.status,
      source: lead.source,
      priority: lead.priority,
      notes: boundedRedactedText(lead.notes, leadNotesLimit),
      recentActivities: lead.activities
        .map((activity) =>
          boundedRedactedText(activity.note, activityNoteLimit),
        )
        .filter((note): note is string => note !== null),
    };
  }
}

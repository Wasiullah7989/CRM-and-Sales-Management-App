import { BadGatewayException, NotFoundException } from '@nestjs/common';
import { Role } from '../generated/prisma/client.js';
import type { AuthUser } from '../auth/auth-user.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiService } from './ai.service.js';
import { CompatibleLlmProvider } from './compatible-llm.provider.js';

describe('AiService', () => {
  const leadId = '00000000-0000-4000-8000-000000000101';
  const now = new Date('2026-01-01T00:00:00.000Z');
  const rep: AuthUser = {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'rep@example.test',
    firstName: 'Sales',
    lastName: 'Rep',
    role: Role.SALES_REP,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
  const admin: AuthUser = { ...rep, role: Role.ADMIN };
  const findFirst = vi.fn();
  const generateSummary = vi.fn();
  const generateEmailDraft = vi.fn();
  const service = new AiService(
    { lead: { findFirst } } as unknown as PrismaService,
    { generateSummary, generateEmailDraft } as unknown as CompatibleLlmProvider,
  );

  beforeEach(() => {
    vi.clearAllMocks();
    findFirst.mockResolvedValue({
      name: 'Jordan Example',
      status: 'QUALIFIED',
      source: 'REFERRAL',
      priority: 'HIGH',
      notes:
        'Contact jordan@example.test at +1 (202) 555-0198 after 2026-01-02.',
      company: { name: 'Example Co' },
      activities: [
        {
          note: 'Discussed priorities; call 202-555-0188 or jordan@example.test.',
        },
      ],
    });
    generateSummary.mockResolvedValue('Qualified lead with clear priorities.');
    generateEmailDraft.mockResolvedValue(
      '{"subject":"Follow-up","body":"Thank you for the discussion."}',
    );
  });

  it('uses an ownership-scoped allowlist and redacts contact details in free text', async () => {
    await service.generateSummary(leadId, rep);

    expect(findFirst).toHaveBeenCalledWith({
      where: { id: leadId, archivedAt: null, ownerId: rep.id },
      select: expect.objectContaining({
        name: true,
        source: true,
        status: true,
        priority: true,
        notes: true,
        company: { select: { name: true } },
        activities: expect.objectContaining({
          take: 5,
          select: { note: true },
        }),
      }),
    });
    expect(findFirst.mock.calls[0][0].select).not.toHaveProperty('email');
    expect(findFirst.mock.calls[0][0].select).not.toHaveProperty('phone');

    const context = generateSummary.mock.calls[0][0];
    expect(context).toMatchObject({
      name: 'Jordan Example',
      companyName: 'Example Co',
      status: 'QUALIFIED',
      source: 'REFERRAL',
      priority: 'HIGH',
      notes: 'Contact [REDACTED_EMAIL] at [REDACTED_PHONE] after 2026-01-02.',
      recentActivities: [
        'Discussed priorities; call [REDACTED_PHONE] or [REDACTED_EMAIL].',
      ],
    });
    expect(JSON.stringify(context)).not.toContain('jordan@example.test');
    expect(JSON.stringify(context)).not.toContain('202-555-0198');
  });

  it('rejects inaccessible leads without invoking the AI provider', async () => {
    findFirst.mockResolvedValue(null);

    await expect(service.generateSummary(leadId, rep)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(generateSummary).not.toHaveBeenCalled();
  });

  it('allows admins to access any unarchived lead', async () => {
    await service.generateSummary(leadId, admin);

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: leadId, archivedAt: null },
      }),
    );
  });

  it('rejects an empty summary', async () => {
    generateSummary.mockResolvedValue('  ');

    await expect(service.generateSummary(leadId, rep)).rejects.toBeInstanceOf(
      BadGatewayException,
    );
  });

  it('returns a trimmed validated email draft', async () => {
    generateEmailDraft.mockResolvedValue(
      '{"subject":" Follow up ","body":"  Thanks for your time.  "}',
    );

    await expect(service.generateEmailDraft(leadId, rep)).resolves.toEqual({
      subject: 'Follow up',
      body: 'Thanks for your time.',
    });
  });

  it.each([
    'not json',
    '{"subject":"Missing body"}',
    '{"subject":"","body":"Body"}',
  ])('rejects an invalid email draft: %s', async (response) => {
    generateEmailDraft.mockResolvedValue(response);

    await expect(
      service.generateEmailDraft(leadId, rep),
    ).rejects.toBeInstanceOf(BadGatewayException);
  });
});

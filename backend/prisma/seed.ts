import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { hash } from 'bcryptjs';
import {
  DealStage,
  LeadStatus,
  Priority,
  PrismaClient,
  Role,
  Source,
  TaskStatus,
} from '../src/generated/prisma/client.js';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL must be configured before running the seed.');
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});
const fixedId = (value: number) =>
  `00000000-0000-4000-8000-${value.toString().padStart(12, '0')}`;

async function main(): Promise<void> {
  const allowWeakPasswords =
    process.env.NODE_ENV !== 'production' &&
    process.env.ALLOW_WEAK_DEMO_PASSWORDS === 'true';
  const getSeedPassword = (name: string, value: string | undefined): string => {
    if (!value || value.length > 72) {
      throw new Error(`${name} must be set to a value of 1 to 72 characters.`);
    }
    if (value.length < 12 && !allowWeakPasswords) {
      throw new Error(
        `${name} must be at least 12 characters unless weak demo passwords are explicitly enabled outside production.`,
      );
    }
    return value;
  };
  const adminPassword = getSeedPassword(
    'SEED_ADMIN_PASSWORD',
    process.env.SEED_ADMIN_PASSWORD,
  );
  const userPassword = getSeedPassword(
    'SEED_USER_PASSWORD',
    process.env.SEED_USER_PASSWORD,
  );
  const demoPassword = getSeedPassword(
    'SEED_DEMO_PASSWORD',
    process.env.SEED_DEMO_PASSWORD,
  );

  const users = [
    {
      id: fixedId(1),
      email: 'admin@example.com',
      firstName: 'Alex',
      lastName: 'Admin',
      role: Role.ADMIN,
      password: adminPassword,
    },
    {
      id: fixedId(2),
      email: 'user@example.com',
      firstName: 'Sam',
      lastName: 'Seller',
      role: Role.SALES_REP,
      password: userPassword,
    },
    {
      id: fixedId(3),
      email: 'rep2@example.test',
      firstName: 'Taylor',
      lastName: 'Rep',
      role: Role.SALES_REP,
      password: demoPassword,
    },
  ];

  for (const user of users) {
    const passwordHash = await hash(user.password, 12);
    const { password, ...userData } = user;
    await prisma.user.upsert({
      where: { id: user.id },
      update: {
        ...userData,
        isActive: true,
        passwordHash,
      },
      create: { ...userData, passwordHash },
    });
  }

  const companies = Array.from({ length: 5 }, (_, index) => ({
    id: fixedId(100 + index),
    name: `Example Company ${index + 1}`,
    website: `https://company${index + 1}.example.test`,
    industry: ['Technology', 'Retail', 'Education', 'Healthcare', 'Logistics'][
      index
    ],
    ownerId: fixedId(2 + (index % 2)),
  }));
  for (const company of companies) {
    await prisma.company.upsert({
      where: { id: company.id },
      update: company,
      create: company,
    });
  }

  const contacts = Array.from({ length: 10 }, (_, index) => ({
    id: fixedId(200 + index),
    firstName: `Contact${index + 1}`,
    lastName: `Example${index + 1}`,
    email: `contact${index + 1}@example.test`,
    phone: `+1-202-555-${String(1000 + index).slice(-4)}`,
    companyId: companies[index % companies.length].id,
    ownerId: companies[index % companies.length].ownerId,
  }));
  for (const contact of contacts) {
    await prisma.contact.upsert({
      where: { id: contact.id },
      update: contact,
      create: contact,
    });
  }

  const leadStatuses = [
    LeadStatus.NEW,
    LeadStatus.CONTACTED,
    LeadStatus.QUALIFIED,
    LeadStatus.CONVERTED,
    LeadStatus.LOST,
  ];
  const leads = Array.from({ length: 20 }, (_, index) => ({
    id: fixedId(300 + index),
    name: `Example Lead ${index + 1}`,
    email: `lead${index + 1}@example.test`,
    phone: `+1-202-555-${String(2000 + index).slice(-4)}`,
    source: [Source.WEBSITE, Source.REFERRAL, Source.SOCIAL_MEDIA, Source.OTHER][
      index % 4
    ],
    status: leadStatuses[index % leadStatuses.length],
    priority: [Priority.LOW, Priority.MEDIUM, Priority.HIGH][index % 3],
    notes: `Synthetic demo notes for example lead ${index + 1}.`,
    ownerId: companies[index % companies.length].ownerId,
    companyId: companies[index % companies.length].id,
    contactId: contacts[index % contacts.length].id,
  }));
  for (const lead of leads) {
    await prisma.lead.upsert({
      where: { id: lead.id },
      update: lead,
      create: lead,
    });
  }

  const stages = [
    DealStage.NEW_OPPORTUNITY,
    DealStage.IN_DISCUSSION,
    DealStage.PROPOSAL,
    DealStage.NEGOTIATION,
    DealStage.WON,
    DealStage.LOST,
  ];
  const deals = Array.from({ length: 10 }, (_, index) => ({
    id: fixedId(400 + index),
    title: `Example Deal ${index + 1}`,
    value: `${(index + 1) * 1250}.00`,
    expectedCloseDate: new Date(Date.UTC(2027, index % 12, 15)),
    stage: stages[index % stages.length],
    ownerId: leads[index].ownerId,
    leadId: leads[index].id,
    companyId: companies[index % companies.length].id,
    contactId: contacts[index % contacts.length].id,
  }));
  for (const [index, deal] of deals.entries()) {
    await prisma.deal.upsert({
      where: { id: deal.id },
      update: deal,
      create: deal,
    });
    await prisma.dealStageHistory.upsert({
      where: { id: fixedId(500 + index) },
      update: {
        fromStage: null,
        toStage: deal.stage,
        changedById: fixedId(1),
      },
      create: {
        id: fixedId(500 + index),
        dealId: deal.id,
        fromStage: null,
        toStage: deal.stage,
        changedById: fixedId(1),
      },
    });
  }

  const now = new Date();
  const tasks = Array.from({ length: 10 }, (_, index) => ({
    id: fixedId(600 + index),
    title: `Example follow-up ${index + 1}`,
    description: 'Synthetic task for local demonstration.',
    dueAt: new Date(now.getTime() + (index - 3) * 86_400_000),
    status:
      index % 5 === 0
        ? TaskStatus.COMPLETED
        : index % 7 === 0
          ? TaskStatus.CANCELLED
          : TaskStatus.PENDING,
    assigneeId: leads[index].ownerId,
    leadId: leads[index].id,
    contactId: contacts[index].id,
    dealId: index < deals.length ? deals[index].id : null,
  }));
  for (const task of tasks) {
    await prisma.task.upsert({
      where: { id: task.id },
      update: task,
      create: task,
    });
  }

  for (let index = 0; index < 5; index += 1) {
    const activity = {
      id: fixedId(700 + index),
      note: `Synthetic activity note ${index + 1}.`,
      authorId: fixedId(2 + (index % 2)),
      leadId: leads[index].id,
      dealId: index < deals.length ? deals[index].id : null,
    };
    await prisma.activity.upsert({
      where: { id: activity.id },
      update: activity,
      create: activity,
    });
  }
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

import { PrismaClient, RequestCategory, RequestPriority, RequestStatus, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

// Demo data so reviewers can log in straight away. Safe to run more than once.
const prisma = new PrismaClient();

async function upsertUser(name: string, email: string, password: string, role: Role) {
  return prisma.user.upsert({
    where: { email },
    update: {},
    create: { name, email, role, passwordHash: await bcrypt.hash(password, 12) },
  });
}

async function main() {
  const admin = await upsertUser('System Admin', 'admin@visionroot.lk', 'Admin@12345', Role.ADMIN);
  const user = await upsertUser('Demo User', 'user@visionroot.lk', 'User@12345', Role.USER);

  if ((await prisma.serviceRequest.count()) > 0) {
    console.log('Seed: requests already exist, skipping sample requests.');
    return;
  }

  const samples: Array<{ title: string; description: string; category: RequestCategory; priority: RequestPriority; status: RequestStatus }> = [
    { title: 'Cannot reset my password', description: 'The reset email never arrives in my inbox or spam folder.', category: 'ACCOUNT', priority: 'HIGH', status: 'PENDING' },
    { title: 'Invoice shows wrong amount', description: 'My November invoice is charged twice for the same subscription.', category: 'BILLING', priority: 'URGENT', status: 'IN_PROGRESS' },
    { title: 'App crashes on file upload', description: 'Uploading a PDF larger than 5MB crashes the web app with a blank screen.', category: 'TECHNICAL', priority: 'MEDIUM', status: 'RESOLVED' },
    { title: 'Request a dark mode', description: 'It would be great to have a dark theme for working late at night.', category: 'OTHER', priority: 'LOW', status: 'CANCELLED' },
    { title: 'VPN disconnects every hour', description: 'The company VPN drops the connection roughly every 60 minutes.', category: 'TECHNICAL', priority: 'HIGH', status: 'PENDING' },
  ];

  const path: Record<RequestStatus, RequestStatus[]> = {
    PENDING: [],
    IN_PROGRESS: ['IN_PROGRESS'],
    RESOLVED: ['IN_PROGRESS', 'RESOLVED'],
    CANCELLED: ['CANCELLED'],
  };

  for (const s of samples) {
    const req = await prisma.serviceRequest.create({
      data: { title: s.title, description: s.description, category: s.category, priority: s.priority, status: s.status, ownerId: user.id },
    });
    let from: RequestStatus | null = null;
    for (const to of ['PENDING' as RequestStatus, ...path[s.status]]) {
      await prisma.requestStatusHistory.create({
        data: { requestId: req.id, fromStatus: from, toStatus: to, changedById: to === 'PENDING' ? user.id : admin.id },
      });
      from = to;
    }
  }
  console.log('Seed complete: admin@visionroot.lk / Admin@12345, user@visionroot.lk / User@12345');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

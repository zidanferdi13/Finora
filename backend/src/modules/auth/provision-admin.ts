import { conflict } from '../../common/errors.js';
import type { PrismaClient } from '../../common/prisma.js';
import { emailSchema, passwordSchema } from '../../common/validation.js';
import { z } from 'zod';
import { writeAudit } from './audit.js';
import { hashPassword } from './password.js';

const inputSchema = z.object({
  email: emailSchema,
  name: z.string().trim().min(1).max(100),
  password: passwordSchema,
});

/**
 * Creates the first ADMIN. Refuses if any admin already exists, so it cannot be abused as a
 * privilege-escalation path. Runs only from the CLI (operator with shell access), never over HTTP.
 */
export async function provisionFirstAdmin(
  prisma: PrismaClient,
  raw: { email: string; name: string; password: string },
): Promise<{ id: string; email: string }> {
  const input = inputSchema.parse(raw);
  const passwordHash = await hashPassword(input.password);

  return prisma.$transaction(
    async (tx) => {
      if ((await tx.user.count({ where: { role: 'ADMIN' } })) > 0) {
        throw conflict('An admin already exists; first-admin provisioning is disabled');
      }
      const user = await tx.user.create({
        data: { email: input.email, name: input.name, passwordHash, role: 'ADMIN' },
        select: { id: true, email: true },
      });
      await tx.auditLog.create({
        data: { userId: user.id, action: 'admin.provisioned', entityType: 'User', entityId: user.id },
      });
      return user;
    },
    { isolationLevel: 'Serializable' },
  );
}

import bcrypt from 'bcryptjs';
import { eq, and } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import { users } from './src/db/schema.ts';

const email = (process.env.SUPERADMIN_EMAIL || '').trim().toLowerCase();
const password = process.env.SUPERADMIN_PASSWORD || '';

if (!email || !password) {
  throw new Error('Set SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD before seeding.');
}

const [existing] = await db
  .select()
  .from(users)
  .where(and(eq(users.email, email), eq(users.role, 'superadmin')))
  .limit(1);

const passwordHash = await bcrypt.hash(password, 10);

if (existing) {
  await db
    .update(users)
    .set({ name: existing.name || 'Super Admin', password: passwordHash, updatedAt: new Date() })
    .where(eq(users.id, existing.id));
  console.log(`Superadmin updated: ${email}`);
} else {
  await db.insert(users).values({
    name: 'Super Admin',
    email,
    password: passwordHash,
    role: 'superadmin',
  });
  console.log(`Superadmin created: ${email}`);
}

process.exit(0);

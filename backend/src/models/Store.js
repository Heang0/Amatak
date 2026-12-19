import { makeModel } from '../db/postgresCompat.js';
import { eq } from 'drizzle-orm';
import { stores } from '../db/schema.ts';

const Store = makeModel('Store');
Store.lockPlan = async (session, id) => {
  const [row] = await session.select({ plan: stores.plan, planId: stores.planId })
    .from(stores).where(eq(stores.id, id)).for('update');
  if (!row) throw new Error('Subscription store not found');
  return { ...row.plan, planId: row.planId };
};
export default Store;

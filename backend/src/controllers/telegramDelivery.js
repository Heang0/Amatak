import { randomBytes } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import { storeTelegramIdentity } from '../services/storeTelegramIdentity.js';

// Never accept a website user ID or Telegram ID from the request body.
export async function telegramDelivery(req, res) {
  res.set('Cache-Control', 'private, no-store');
  if (!req.merchantTelegramCustomer || req.user?.role !== 'customer' || !req.authStoreId) {
    return res.sendStatus(403);
  }
  const saving = req.method === 'POST';
  const fields = ['recipientName', 'phoneNumber', 'addressString'];
  const input = {};
  if (saving) {
    for (const field of fields) {
      const value = req.body?.[field];
      if (typeof value !== 'string' || !value.trim() || value.length > 500) {
        return res.status(400).json({ message: 'Invalid delivery details' });
      }
      input[field] = value.trim();
    }
  }
  try {
    const contact = await storeTelegramIdentity.getContact(req.authStoreId, req.user._id);
    if (!contact?.telegramId) return res.sendStatus(403);
    const result = await db.transaction(async tx => {
      const telegramId = contact.telegramId;
      if (saving) {
        // Match website Telegram sign-in, including first-time customers.
        await tx.insert(users).values({
          name: req.user.name || 'Telegram Customer', telegramId, role: 'customer',
        }).onConflictDoNothing();
      }
      const query = tx.select({ id: users.id, role: users.role, addresses: users.addresses })
        .from(users).where(eq(users.telegramId, telegramId));
      const [owner] = await (saving ? query.for('update') : query);
      if (!owner) return saving ? null : [];
      if (owner.role !== 'customer') return null;
      const addresses = owner.addresses || [];
      if (saving) {
        const existing = addresses.find(a => fields.every(field => a[field] === input[field]));
        if (!existing) {
          for (const a of addresses) a.isDefault = false;
          addresses.push({ ...input, _id: randomBytes(12).toString('hex'), isDefault: true });
          await tx.update(users).set({ addresses, updatedAt: new Date() })
            .where(and(eq(users.id, owner.id), eq(users.telegramId, telegramId), eq(users.role, 'customer')));
        }
      }
      return addresses.map(({ recipientName, phoneNumber, addressString, isDefault }) =>
        ({ recipientName, phoneNumber, addressString, isDefault }));
    });
    if (!result) return res.sendStatus(403);
    return res.json(result);
  } catch {
    return res.status(500).json({ message: 'Delivery details unavailable' });
  }
}

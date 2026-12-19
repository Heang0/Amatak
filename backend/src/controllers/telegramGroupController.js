import Store from '../models/Store.js';

const owner = req => ({ _id: req.params.id, ownerId: req.user._id });
const fields = 'name telegramGroupId +telegramGroupName +telegramPending +telegramLinkExpiresAt';

async function sendTest(store) {
  try {
    const { default: bot } = await import('../services/telegramBot.js');
    if (!bot) return false;
    await bot.sendMessage(store.telegramGroupId, '✅ ' + store.name + ' • Telegram notifications test / សាកល្បងការជូនដំណឹង');
    return true;
  } catch {
    return false;
  }
}

export async function groupStatus(req, res) {
  const store = await Store.findOne(owner(req)).select(fields);
  if (!store) return res.sendStatus(404);
  let name = store.telegramGroupName;
  // Older connections stored only the chat ID.
  if (store.telegramGroupId && !name) {
    try {
      const { default: bot } = await import('../services/telegramBot.js');
      name = (await bot?.getChat(store.telegramGroupId))?.title;
      if (name) await Store.updateOne({ ...owner(req), telegramGroupId: store.telegramGroupId },
        { $set: { telegramGroupName: name } });
    } catch { /* Keep the ID available so the owner can disconnect an unreachable group. */ }
  }
  res.set('Cache-Control', 'no-store').json({
    current: store.telegramGroupId ? { groupId: store.telegramGroupId, name } : null,
    pending: store.telegramPending?.expiresAt > new Date() ? store.telegramPending : null,
    waitingUntil: store.telegramLinkExpiresAt > new Date() ? store.telegramLinkExpiresAt : null,
  });
}

export async function manageGroup(req, res) {
  const { action } = req.params;
  const { requestId, groupId } = req.body || {};
  const filter = owner(req);
  const clear = { telegramPending: 1, telegramLinkCode: 1, telegramLinkExpiresAt: 1 };
  let store;
  if (action === 'approve' || action === 'reject') {
    if (typeof requestId !== 'string' || !requestId) return res.sendStatus(400);
    filter['telegramPending.requestId'] = requestId;
    filter['telegramPending.expiresAt'] = { $gt: new Date() };
    const update = { $unset: clear };
    if (action === 'approve') {
      // Never accept a destination supplied by the browser.
      const candidate = await Store.findOne(filter).select('+telegramPending');
      if (!candidate) return res.sendStatus(409);
      const pending = candidate.telegramPending;
      update.$set = { telegramGroupId: pending.groupId, telegramGroupName: pending.name };
    }
    store = await Store.findOneAndUpdate(filter, update, { new: true });
  } else if (action === 'disconnect' || action === 'test') {
    if (typeof groupId !== 'string' || !groupId) return res.sendStatus(400);
    filter.telegramGroupId = groupId;
    store = action === 'test'
      ? await Store.findOne(filter)
      : await Store.findOneAndUpdate(filter, {
          $unset: { ...clear, telegramGroupId: 1, telegramGroupName: 1 },
        }, { new: true });
  } else return res.sendStatus(404);

  if (!store) return res.sendStatus(409);
  const sent = ['approve', 'test'].includes(action) ? await sendTest(store) : undefined;
  res.json({ sent });
}

import express from 'express';
import { sql as client } from '../db/index.ts';
import { protect, authorize } from '../middlewares/authMiddleware.js';
import { sessionHistory } from '../utils/generateToken.js';

export function merchantRouter(sql = client) {
  const router = express.Router();
  router.use(protect, authorize('store_admin'), (req,res,next) => {
    res.set('Cache-Control','no-store');
    next();
  });
  router.get('/sessions', sessionHistory);
  router.use(async (req,res,next) => {
    const [store] = await sql`select id from stores where owner_id=${req.user._id} limit 1`;
    if (!store) return res.sendStatus(404);
    res.locals.store = store.id;
    next();
  });
  router.get('/dashboard', async (req,res) => {
    const id = res.locals.store;
    const [low, activity] = await Promise.all([
      sql`select id,title,title_km,stock from products where store_id=${id} and stock<=5 order by stock,title limit 10`,
      sql`select * from (
        select id,order_status::text as status, total_amount as amount,payment_currency as currency,created_at as at
        from orders where store_id=${id} and payment_status='PAID'
        union all
        select id,title,null,null,created_at from products where store_id=${id}
      ) events order by at desc limit 6`
    ]);
    res.json({low,activity});
  });
  router.get('/stock', async (req,res) => {
    const before = req.query.before || '9223372036854775807';
    if (typeof before !== 'string' || !/^\d{1,19}$/.test(before) || BigInt(before)>9223372036854775807n) return res.sendStatus(400);
    res.json(await sql`select id,title,old_stock,new_stock,changed_at from private.stock_changes
      where store_id=${res.locals.store} and id<${before} order by id desc limit 21`);
  });
  router.get('/payments', async (req,res) => {
    res.json(await sql`select p.id,p.amount,p.currency,p.created_at,p.paid_at,p.billing_cycle,p.status,s.name,s.name_km
      from subscription_payments p join subscription_plans s on s.id=p.plan_id
      where p.store_id=${res.locals.store} order by p.created_at desc`);
  });
  router.get('/catalog', async (req,res) => {
    res.json(await sql`select id,title,title_km,sku,price,stock,discount_percentage from products
      where store_id=${res.locals.store} order by title,id`);
  });
  router.put('/categories', async (req,res) => {
    const ids = req.body?.ids;
    if (!Array.isArray(ids) || !ids.length || ids.some(id=>typeof id !== 'string') || new Set(ids).size !== ids.length)
      return res.sendStatus(400);
    const saved = await sql.begin(async tx => {
      const rows = await tx`select id from categories where store_id=${res.locals.store} order by id for update`;
      const valid = new Set(rows.map(row=>row.id));
      if (valid.size !== ids.length || !ids.every(id=>valid.has(id))) return false;
      await tx`update categories c set position=a.rank::integer from
        jsonb_array_elements_text(${JSON.stringify(ids)}::text::jsonb) with ordinality a(id,rank)
        where c.store_id=${res.locals.store} and c.id=a.id`;
      return true;
    });
    res.sendStatus(saved ? 204 : 409);
  });
  return router;
}
export default merchantRouter();

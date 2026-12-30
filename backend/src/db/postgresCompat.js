import { createHash, randomBytes } from 'node:crypto';
import { and, count, eq, gte, inArray, lt, ne, sql } from 'drizzle-orm';
import { isDeepStrictEqual } from 'node:util';
import { db } from './index.ts';
import * as schema from './schema.ts';
import bcrypt from 'bcryptjs';

const registries = new Map();
const modelTables = {
  User: schema.users, Store: schema.stores, Product: schema.products,
  Category: schema.categories, Order: schema.orders, PromoCode: schema.promoCodes,
  SubscriptionPlan: schema.subscriptionPlans, SubscriptionPayment: schema.subscriptionPayments,
  TelegramSession: schema.telegramSessions,
};

const get = (obj, path) => path.split('.').reduce((v, k) => v == null ? undefined : v[k], obj);
const set = (obj, path, value) => {
  const parts = path.split('.');
  let cur = obj;
  for (let i = 0; i < parts.length - 1; i++) cur = cur[parts[i]] ??= {};
  cur[parts.at(-1)] = value;
};

function matchesValue(actual, expected) {
  if (expected instanceof Date) return +actual === +expected;
  if (expected instanceof RegExp) return expected.test(actual ?? '');
  if (expected && typeof expected === 'object' && !Array.isArray(expected)) {
    if ('$regex' in expected) return String(actual ?? '').toLowerCase().includes(String(expected.$regex).toLowerCase());
    if ('$exists' in expected) return (actual != null) === expected.$exists;
    if ('$in' in expected) return expected.$in.map(String).includes(String(actual));
    if ('$ne' in expected) return String(actual) !== String(expected.$ne);
    if ('$gt' in expected && !(actual > expected.$gt)) return false;
    if ('$gte' in expected && !(actual >= expected.$gte)) return false;
    if ('$lt' in expected && !(actual < expected.$lt)) return false;
    if ('$lte' in expected && !(actual <= expected.$lte)) return false;
    if (['$gt','$gte','$lt','$lte'].some(k => k in expected)) return true;
  }
  return expected == null ? actual == null : String(actual) === String(expected);
}

function matches(doc, filter = {}) {
  if (!filter || Object.keys(filter).length === 0) return true;
  const { $or, ...andFilters } = filter;
  const matchesAndFilters = Object.entries(andFilters).every(([path, expected]) => matchesValue(get(doc, path), expected));
  const matchesOrFilters = !$or || $or.some(v => matches(doc, v));
  return matchesAndFilters && matchesOrFilters;
}

function toDocument(row, name) {
  if (!row) return null;
  const doc = { ...row, _id: row.id };
  if (name === 'Store') {
    if (doc.telegramPending?.expiresAt) doc.telegramPending.expiresAt = new Date(doc.telegramPending.expiresAt);
    doc.plan = { ...(row.plan || {}) };
    if (row.planId != null) doc.plan.planId = row.planId;
  }
  if (name === 'Category') doc.parentCategory = row.parentCategoryId;
  if (name === 'Product') doc.category = row.categoryId;
  if (name === 'Order') doc.items = row.items || [];
  if (name === 'User') doc.favorites = (row.favorites || []);
  // Legacy JSON addresses had no subdocument IDs. Keep them selectable across reads.
  if (name === 'User' && Array.isArray(doc.addresses)) {
    doc.addresses = doc.addresses.map((a, i) => a._id ? a : {
      ...a, _id: createHash('sha256').update(JSON.stringify([row.id, i, a])).digest('hex').slice(0, 24),
    });
  }
  Object.defineProperty(doc, '__modelName', { value: name, enumerable: false });
  Object.defineProperty(doc, '__original', { value: structuredClone(row), enumerable: false, writable: true });
  if (name === 'User' && Array.isArray(doc.addresses)) doc.__original.addresses = structuredClone(doc.addresses);
  return doc;
}

function mapInput(name, input) {
  const out = { ...input };
  if (out._id != null) { out.id = out._id; delete out._id; }
  if (name === 'Category' && 'parentCategory' in out) { out.parentCategoryId = out.parentCategory; delete out.parentCategory; }
  if (name === 'Product' && 'category' in out) { out.categoryId = out.category; delete out.category; }
  if (name === 'Store' && out.plan?.planId != null) {
    out.planId = out.plan.planId._id || out.plan.planId;
    out.plan = {...out.plan, planId:out.planId};
  }
  for (const field of ['storeId','customerId','ownerId','categoryId','parentCategoryId','planId']) {
    if (out[field]?._id) out[field] = out[field]._id;
  }
  delete out.items;
  for (const k of ['owner', 'store', 'customer', 'plan']) {
    if (out[k] && typeof out[k] === 'object' && out[k]._id) out[k] = out[k]._id;
  }
  return out;
}

export async function attachOrderItems(rows, connection = db) {
  if (!rows.length) return rows;
  const all = await connection.select().from(schema.orderItems).where(inArray(schema.orderItems.orderId, rows.map(r => r.id)));
  const byOrder = new Map();
  for (const item of all) {
    let group = byOrder.get(item.orderId);
    if (!group) {
      group = [];
      byOrder.set(item.orderId, group);
    }
    group.push({ ...item, _id: item.id, productId: item.productId });
  }
  return rows.map(r => ({ ...r, items: byOrder.get(r.id) || [] }));
}

export function makeModel(name) {
  const table = modelTables[name];
  if (!table) throw new Error(`Unknown compatibility model ${name}`);

  async function rows(filter = {}, connection = db, lock = false) {
    const conditions = [];
    for (const [key, value] of Object.entries(filter)) {
      const field = key === '_id' ? 'id' : key;
      if (!Object.hasOwn(table, field) || !table[field]?.dataType) continue;
      if (['string','number','boolean'].includes(typeof value)) conditions.push(eq(table[field],value));
      else if (Array.isArray(value?.$in)) conditions.push(inArray(table[field],value.$in));
    }
    const query = connection.select().from(table).where(and(...conditions));
    let result = await (lock ? query.for('update') : query);
    if (name === 'Order') result = await attachOrderItems(result, connection);
    return result.map(r => attachDocumentMethods(toDocument(r, name), name, table));
  }

  class Query {
    constructor(promise) { this.promise = promise; this._sort = null; this._limit = null; this._skip = null; this._select = null; this._populate = []; }
    sort(value) { this._sort = value; return this; }
    limit(value) { this._limit = value; return this; }
    skip(value) { this._skip = value; return this; }
    select(value) { this._select = value; return this; }
    populate(path, fields) { this._populate.push({ path: typeof path === 'object' ? path.path : path, fields: typeof path === 'object' ? path.select : fields }); return this; }
    lean() { this._lean = true; return this; }
    async execute() {
      let docs = await this.promise;
      if (this._select) {
        const exclusions = this._select.split(/\s+/).filter(x => x.startsWith('-')).map(x => x.slice(1));
        const fields = this._select.split(/\s+/).filter(x => x && !x.startsWith('-'));
        const inclusions = fields.some(x=>!x.startsWith('+')) ? fields.map(x=>x.replace(/^\+/,'')) : [];
        docs = docs.map(d => {
          if (exclusions.length) {
            const c = d;
            for (const k of exclusions) if (k.includes('.')) { const parts = k.split('.'); const leaf = parts.pop(); const parent = get(c,parts.join('.')); if (parent) delete parent[leaf]; } else delete c[k];
            return c;
          }
          if (inclusions.length) { const c = {}; for (const k of inclusions) if (get(d,k) !== undefined) set(c,k,get(d,k)); c._id = d._id; return c; }
          return d;
        });
      }
      for (const p of this._populate) await populateDocs(docs, p.path, p.fields);
      if (this._sort) docs.sort((a,b) => {
        for (const [k,dir] of Object.entries(this._sort)) {
          const av = get(a,k), bv = get(b,k);
          if (av == null || bv == null) continue;
          if (av < bv) return dir < 0 ? 1 : -1;
          if (av > bv) return dir < 0 ? -1 : 1;
        }
        return 0;
      });
      if (this._skip) docs = docs.slice(this._skip);
      if (this._limit != null) docs = docs.slice(0, this._limit);
      if (this._lean) docs = docs.map(d => JSON.parse(JSON.stringify(d)));
      return this.single ? docs[0] ?? null : docs;
    }
    then(resolve,reject) { return this.execute().then(resolve,reject); }
  }

  const Model = function(data = {}) {
    const doc = toDocument(mapInput(name,data),name);
    doc._id ??= randomBytes(12).toString('hex');
    if (data.items) doc.items = data.items;
    Object.assign(this,doc);
    Object.defineProperty(this,'__new',{value:true,writable:true});
    return this;
  };
  const prototypeMethods = attachDocumentMethods({}, name, table);
  Object.assign(Model.prototype,prototypeMethods);
  Model.prototype.deleteOne = prototypeMethods.deleteOne;
  Model.prototype.validate = prototypeMethods.validate;
  Model.prototype.populate = prototypeMethods.populate;
  Model.modelName = name;
  Model.db = { transaction: async fn => db.transaction(async tx => fn(tx)) };
  Model.exists = async filter => (await rows(filter)).some(d => matches(d, filter)) ? { _id: 'existing' } : null;
  Model.hydrate = data => {
    const doc = attachDocumentMethods(toDocument(mapInput(name, data), name), name, table);
    if (name === 'Product' && data.sku != null) {
      const originalSku = data.sku;
      Object.defineProperty(doc, 'sku', { configurable: true, enumerable: true, get: () => originalSku, set: () => originalSku });
    }
    if (name === 'User') doc.validate = async () => doc;
    if (name === 'Product') doc.validate = async () => doc;
    return doc;
  };

  Model.find = filter => new Query(rows(filter).then(ds => ds.filter(d => matches(d, filter))));
  Model.findOne = filter => Object.assign(Model.find(filter).limit(1), { single: true });
  Model.findById = id => Model.findOne({ _id: id });
  const insert = async (input,tx) => {
    const data = mapInput(name, input);
    if (!input.__new) delete data.id;
    delete data.createdAt;
    delete data.updatedAt;
    const [created] = await tx.insert(table).values(data).returning();
    const doc = toDocument(created, name);
    if (name === 'Order' && input.items?.length) {
      await tx.insert(schema.orderItems).values(input.items.map(i => ({
        orderId: created.id, productId: i.productId?._id || i.productId, quantity: i.quantity,
        price: i.price, selectedVariants: i.selectedVariants || {},
      })));
      doc.items = input.items;
    }
    attachDocumentMethods(doc, name, table);
    return doc;
  };
  Model.create = (input,session) => session ? insert(input,session) : db.transaction(tx=>insert(input,tx));
  Model.countDocuments = async (filter = {}) => {
    // Count common store and subscription filters without hydrating orders or items.
    const conditions = [];
    for (const [key, value] of Object.entries(filter)) {
      if (key === 'storeId' && table.storeId && typeof value === 'string') {
        conditions.push(eq(table.storeId, value));
      } else if (name === 'Order' && key === 'paymentStatus' && value === 'PAID') {
        conditions.push(eq(table.paymentStatus, value));
      } else if (name === 'Order' && key === 'orderStatus' && value?.$ne === 'CANCELLED' && Object.keys(value).length === 1) {
        conditions.push(ne(table.orderStatus, value.$ne));
      } else if (name === 'Order' && key === 'createdAt' && value?.$gte instanceof Date &&
                 value.$lt instanceof Date && Object.keys(value).length === 2) {
        conditions.push(gte(table.createdAt, value.$gte), lt(table.createdAt, value.$lt));
      } else {
        // Keep the compatibility matcher for complex search and category filters.
        return (await rows(filter)).filter(d => matches(d, filter)).length;
      }
    }
    const [result] = await db.select({ total: count() }).from(table).where(and(...conditions));
    return result.total;
  };
  Model.deleteMany = async filter => {
    const ds = (await rows(filter)).filter(d => matches(d, filter));
    for (const d of ds) await db.delete(table).where(sql`${table.id} = ${d.id}`);
    return { deletedCount: ds.length };
  };
  Model.deleteOne = async filter => Model.deleteMany(filter);
  Model.updateOne = async (filter, update, options) => ({
    matchedCount: (await Model.findOneAndUpdate(filter, update, options)) ? 1 : 0
  });
  Model.findOneAndUpdate = (filter, update, options = {}) => {
    const run = async tx => {
      const doc = (await rows(filter, tx, true)).find(d => matches(d, filter));
      if (!doc) {
        if (!options.upsert) return [];
        const created = await Model.create(update.$setOnInsert || update.$set || update,tx);
        return [options.includeResultMetadata ? { value: created, lastErrorObject: { upserted: created.id } } : created];
      }
      if (update.$setOnInsert) return [options.includeResultMetadata ? { value: doc, lastErrorObject: {} } : doc];
      const patch = { ...(update.$set || update) };
      for (const k of Object.keys(update.$unset || {})) patch[k] = null;
      for (const [k, n] of Object.entries(update.$inc || {})) patch[k] = (doc[k] || 0) + n;
      for (const [key,value] of Object.entries(patch)) {
        if (key.startsWith('$')) delete patch[key];
        else if (key.includes('.')) {
          const root = key.split('.')[0];
          patch[root] ??= structuredClone(doc[root] || {});
          set(patch,key,value);
          delete patch[key];
        }
      }
      const values = mapInput(name, patch);
      delete values.id;
      if (name === 'User' && 'password' in values) throw Error('Use password change service');
      const [saved] = await tx.update(table).set(values).where(eq(table.id,doc.id)).returning();
      if (options.new === false) return [doc];
      if (name === 'Order') saved.items = doc.items;
      return [attachDocumentMethods(toDocument(saved,name),name,table)];
    };
    return Object.assign(new Query(options.session ? run(options.session) : db.transaction(run)), { single: true });
  };
  Model.findByIdAndUpdate = (id, update, options) => Model.findOneAndUpdate({ _id:id },update,options);
  Model.findByIdAndDelete = async id => db.delete(table).where(eq(table.id,id));
  Model.populate = async (docs, options) => {
    await populateDocs(Array.isArray(docs) ? docs : [docs],options.path || options,options.select,name);
    return docs;
  };
  Model.aggregate = async pipeline => aggregateRows(await rows(pipeline[0]?.$match),pipeline);
  Model.updateMany = async (filter, update) => {
    const docs = await Model.find(filter);
    for (const d of docs) await Model.updateOne({...filter,_id:d.id},update);
    return { modifiedCount:docs.length };
  };
  registries.set(name, Model);
  return Model;
}

function evaluate(doc, expr) {
  if (typeof expr === 'string' && expr.startsWith('$')) {
    const path = expr.slice(1);
    if (path.startsWith('items.') && Array.isArray(doc.items)) return doc.items.map(item => get(item,path.slice(6)));
    return get(doc,path);
  }
  if (!expr || typeof expr !== 'object') return expr;
  const value = e => evaluate(doc,e);
  if (expr.$dateToString) {
    const { date,timezone = 'UTC' } = expr.$dateToString;
    return new Intl.DateTimeFormat('sv-SE',{ timeZone: timezone }).format(new Date(value(date)));
  }
  if (expr.$multiply) return expr.$multiply.map(value).reduce((a,b)=>a*b,1);
  if (expr.$sum) return [value(expr.$sum)].flat().reduce((a,b)=>a+Number(b || 0),0);
  if (expr.$eq) return value(expr.$eq[0]) === value(expr.$eq[1]);
  if (expr.$cond) return value(expr.$cond[value(expr.$cond[0]) ? 1 : 2]);
  throw Error('Unsupported aggregation expression');
}

function aggregateRows(rows,pipeline) {
  let data = rows;
  for (const stage of pipeline) {
    if (stage.$match) data = data.filter(d=>matches(d,stage.$match));
    else if (stage.$facet) data = [Object.fromEntries(Object.entries(stage.$facet).map(([k,p])=>[k,aggregateRows(data,p)]))];
    else if (stage.$unwind) {
      const k = stage.$unwind.slice(1);
      data = data.flatMap(d=>(d[k] || []).map(v=>({...d,[k]:v})));
    } else if (stage.$group) {
      const groups = new Map();
      for (const d of data) {
        const id = evaluate(d,stage.$group._id);
        const row = groups.get(id) || {_id:id};
        for (const [k,expr] of Object.entries(stage.$group)) {
          if (k !== '_id') row[k] = (row[k] || 0) + evaluate(d,expr);
        }
        groups.set(id,row);
      }
      data = [...groups.values()];
    } else if (stage.$sort) data = [...data].sort((a,b)=>{
      for (const [k,dir] of Object.entries(stage.$sort)) if (a[k] !== b[k]) return a[k] < b[k] ? -dir : dir;
      return 0;
    });
    else if (stage.$limit) data = data.slice(0,stage.$limit);
    else throw Error('Unsupported aggregation stage');
  }
  return data;
}

function attachDocumentMethods(doc,name,table) {
  if (name === 'User') doc.matchPassword = async function(entered) {
    return !!this.password && typeof entered === 'string' && bcrypt.compare(entered,this.password);
  };
  doc.toObject = function() { return {...this}; };
  doc.save = async function(session) {
    if (this.__new || !this._id) {
      const created = await registries.get(name).create(this,session);
      this.__new = false;
      Object.assign(this,created);
      Object.defineProperty(this,'__original',{ value:created.__original,writable:true });
      return this;
    }
    const values = mapInput(name,this);
    const changed = {};
    for (const [k,v] of Object.entries(values)) {
      if (!Object.hasOwn(table,k) || ['id','createdAt','updatedAt'].includes(k) || typeof v === 'function') continue;
      if (!isDeepStrictEqual(v,this.__original?.[k])) changed[k] = v;
    }
    if (!Object.keys(changed).length) return this;
    if (name === 'User' && 'password' in changed) {
      changed.password = await bcrypt.hash(changed.password,12);
      this.password = changed.password;
    }
    await (session || db).update(table).set(changed).where(eq(table.id,this._id));
    Object.assign(this.__original,structuredClone(changed));
    return this;
  };
  doc.deleteOne = async function() { await db.delete(table).where(eq(table.id,this._id)); };
  doc.populate = async function(path,fields) {
    await populateDocs([this],path.path || path,path.select || fields,name);
    return this;
  };
  doc.validate = async function() { return this; };
  doc.isModified = key => !isDeepStrictEqual(doc[key],doc.__original?.[key]);
  return doc;
}

async function populateDocs(docs,path,fields,name) {
  const [root,...rest] = path.split('.');
  const ref = path === '_id' ? name : ({
    customerId:'User',cashierId:'User',ownerId:'User',storeId:'Store',productId:'Product',
    categoryId:'Category',category:'Category',parentCategory:'Category',planId:'SubscriptionPlan'
  })[rest.at(-1) || root];
  const Model = registries.get(ref);
  if (!Model) return;
  // Flatten line items across all orders before resolving their products.
  if (rest.length && docs.some(doc => Array.isArray(doc[root]))) {
    const items = docs.flatMap(doc => Array.isArray(doc[root]) ? doc[root] : []);
    await populateDocs(items, rest.join('.'), fields, name);
    docs = docs.filter(doc => !Array.isArray(doc[root]));
  }

  const targets = new Map();
  for (const doc of docs) {
    const raw = get(doc,path);
    if (!raw) continue;
    const id = String(raw._id || raw.id || raw);
    if (!targets.has(id)) targets.set(id, []);
    targets.get(id).push(doc);
  }

  // Bound the SQL parameter count and preserve independent, projected results.
  const ids = [...targets.keys()];
  const projection = fields || '-password -paymentSettings.cutluyApiKey';
  for (let i = 0; i < ids.length; i += 250) {
    const batch = ids.slice(i, i + 250);
    const rows = await Model.find({ _id: { $in: batch } }).select(projection).lean();
    for (const row of rows) {
      for (const doc of targets.get(String(row._id)) || []) {
        set(doc, path, structuredClone(row));
      }
    }
  }
}

export { registries, modelTables };

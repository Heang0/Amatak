import jwt from 'jsonwebtoken';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { TOTP } from 'otpauth';
import { sql } from '../db/index.ts';
import User from '../models/User.js';

const production = process.env.NODE_ENV === 'production';
const persistent = production || process.env.PERSIST_SESSIONS === 'true';
const cache = new Map();
const ttl = 7 * 86400000;
const digest = value => createHash('sha256').update(value).digest('hex');
const fresh = () => randomBytes(32).toString('base64url');
const baseCookie = production ? '__Host-amatak-refresh' : 'amatak-refresh';
const options = { httpOnly:true, secure:production, sameSite:'strict', path:'/' };
const issuer = 'amatak-api';
const sign = (userId,sid) => jwt.sign({ userId,sid },process.env.JWT_SECRET,{
  issuer, audience:'amatak', algorithm:'HS256', expiresIn:'15m'
});

export const passwordRequirements = 'Use at least 6 characters, including a number and a symbol (maximum 72 bytes).';
export const validPassword = value => typeof value === 'string' &&
  Buffer.byteLength(value) <= 72 && [...value].length >= 6 &&
  /\p{Nd}/u.test(value) && /[\p{P}\p{S}]/u.test(value);
const disabled = id => (process.env.DISABLED_USER_IDS || '').split(',').includes(id);

export async function issueSession(req,res,user) {
  const id = String(user._id);
  if (disabled(id)) return res.status(403).json({message:'Account disabled'});
  const secrets = JSON.parse(process.env.MFA_SECRETS || '{}');
  const secret = secrets[id];
  if (production && user.role === 'superadmin' && !secret) {
    return res.status(403).json({message:'Administrator MFA setup required'});
  }
  let step = null;
  if (secret) {
    const token = req.body?.otp;
    const timestamp = Date.now();
    const delta = typeof token === 'string' && /^\d{6}$/.test(token)
      ? new TOTP({secret}).validate({token,window:1,timestamp}) : null;
    if (delta == null) return res.status(401).json({message:'Authenticator code required or invalid'});
    step = Math.floor(timestamp / 30000) + delta;
  }
  const sid = randomUUID();
  const raw = fresh();
  const hash = digest(raw);
  const expires = new Date(Date.now()+ttl);
  if (persistent) {
    const inserted = await sql`insert into private.amatak_sessions
      (sid,user_id,refresh_hash,expires_at,otp_step) values (${sid},${id},${hash},${expires.toISOString()}::timestamptz,${step})
      on conflict do nothing returning sid`;
    if (!inserted.length) return res.status(401).json({message:'Wait for a new authenticator code'});
  } else {
    for (const [key,row] of cache) {
      if (row.expires <= new Date()) cache.delete(key);
      else if (step !== null && row.step === step && row.id === id)
        return res.status(401).json({message:'Wait for a new authenticator code'});
    }
    cache.set(sid,{id,hash,expires,step,created:new Date()});
  }
  const cookie = user.role === 'customer' ? baseCookie+'-customer' : baseCookie;
  res.cookie?.(cookie,raw,{...options,maxAge:ttl});
  if (production) console.info(JSON.stringify({event:'session_created',userId:id,role:user.role}));
  return sign(id,sid);
}

export async function authenticate(token) {
  const {userId,sid} = jwt.verify(token,process.env.JWT_SECRET,{algorithms:['HS256'],issuer,audience:'amatak'});
  if (!sid || !userId || disabled(userId)) return null;
  if (persistent) {
    const [row] = await sql`select sid from private.amatak_sessions where sid=${sid} and user_id=${userId}
      and revoked_at is null and expires_at>now()`;
    if (!row) return null;
  } else {
    const row = cache.get(sid);
    if (!row || row.id !== userId || row.revoked || row.expires <= new Date()) return null;
  }
  return User.findById(userId).select('-password');
}

export async function sessionHistory(req, res) {
  const id = String(req.user._id);
  // protect has already verified this bearer token.
  const current = jwt.decode(req.get('authorization').slice(7)).sid;
  const rows = persistent
    ? await sql`select sid,created_at as created,expires_at as expires,revoked_at as revoked
        from private.amatak_sessions where user_id=${id}
        order by (revoked_at is null and expires_at > now()) desc, created_at desc`
    : [...cache].filter(([,row]) => row.id === id).reverse().map(([sid,row]) => ({...row,sid}));
  res.set('Cache-Control','no-store').json(rows.map(row => ({
    created: row.created, expires: row.expires, current: row.sid === current,
    active: !row.revoked && new Date(row.expires) > new Date(),
  })));
}

export async function revokeAll(id, tx = sql) {
  if (persistent) await tx`update private.amatak_sessions set revoked_at=now() where user_id=${id} and revoked_at is null`;
  else for (const row of cache.values()) if (row.id === id) row.revoked=true;
}

export function setRotatedCookie(res, cookie, next, expires) {
  // Drizzle returns PostgreSQL timestamps as text, while the memory cache uses Date.
  res.cookie(cookie, next, { ...options, expires: new Date(expires) });
}

export async function rotateSession(req,res) {
  if (req.get('X-Amatak-Session') !== '1') return res.sendStatus(403);
  const customer = req.get('X-Amatak-Session-Type') === 'customer';
  const cookie = customer ? baseCookie+'-customer' : baseCookie;
  const logout = req.path === '/logout';
  const raw = req.get('cookie')?.split(/;\s*/).find(v=>v.startsWith(cookie+'='))?.slice(cookie.length+1);
  const next = fresh();
  let session;
  if (raw) {
    const hash = digest(raw);
    if (persistent) {
      [session] = await sql`update private.amatak_sessions set refresh_hash=${digest(next)},
        revoked_at=${logout ? new Date().toISOString() : null}::timestamptz
        where refresh_hash=${hash} and revoked_at is null
        and expires_at>now() returning sid,user_id as id,expires_at as expires`;
    } else {
      for (const [sid,row] of cache) if (row.hash === hash && !row.revoked && row.expires > new Date()) {
        row.hash=digest(next);
        row.revoked=logout;
        session={...row,sid};
        break;
      }
    }
  }
  if (logout) {
    res.clearCookie(cookie,options);
    return res.sendStatus(204);
  }
  if (!session || disabled(session.id)) return res.sendStatus(401);
  const user = await User.findById(session.id).select('-password');
  if (!user || (user.role === 'customer') !== customer) return res.sendStatus(401);
  setRotatedCookie(res,cookie,next,session.expires);
  res.json({
    _id:session.id,token:sign(session.id,session.sid),role:user.role,
    name:user.name,email:user.email,phone:user.phone,address:user.address,profilePic:user.profilePic,
    ...(customer && {addresses:user.addresses, favorites:user.favorites}),
  });
}

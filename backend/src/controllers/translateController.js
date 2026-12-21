import { createHash } from 'node:crypto';
import { sql } from '../db/index.ts';

const recent = new Map();
const pending = new Map();

export function translationCache(query = sql) {
  return {
    async get(user, key) {
      const [row] = await query`select translation from private.translation_cache
        where user_id=${user} and fingerprint=${key} and expires_at>now()`;
      return row?.translation;
    },
    async put(user, key, value) {
      await query`insert into private.translation_cache(user_id,fingerprint,translation,expires_at)
        values(${user},${key},${value},now()+interval '30 days')
        on conflict(user_id,fingerprint) do update
        set translation=excluded.translation, expires_at=excluded.expires_at`;
      await query`delete from private.translation_cache where expires_at<=now()`;
    },
  };
}

let googleRetryAfter = 0;

// MyMemory accepts up to 500 UTF-8 bytes. Prefer breaks between words.
export function splitTranslation(text) {
  const parts = [];
  let line = '';
  for (const word of text.split(/(\s+)/u)) {
    if (Buffer.byteLength(line + word) > 480 && line) {
      parts.push(line);
      line = '';
    }
    for (const char of word) {
      if (Buffer.byteLength(line + char) > 480) {
        parts.push(line);
        line = '';
      }
      line += char;
    }
  }
  if (line) parts.push(line);
  return parts;
}

async function freeTranslation(text, from, to) {
  if (Date.now() >= googleRetryAfter) {
    try {
      const params = new URLSearchParams({ client: 'gtx', sl: from, tl: to, dt: 't', q: text });
      const response = await fetch('https://translate.googleapis.com/translate_a/single?' + params, {
        signal: AbortSignal.timeout(2200),
      });
      if (response.status === 429) googleRetryAfter = Date.now() + 15 * 60_000;
      if (response.ok) {
        const data = await response.json();
        const result = data?.[0]?.map(item => item?.[0]).join('').trim();
        if (result) return result;
      }
    } catch {
      // Try the secondary provider on timeouts and network failures.
    }
  }

  const parts = splitTranslation(text);
  const output = [];
  for (let i = 0; i < parts.length; i += 3) {
    const batch = await Promise.all(parts.slice(i, i + 3).map(async part => {
      if (!part.trim()) return part;
      const params = new URLSearchParams({ q: part.trim(), langpair: from + '|' + to });
      const response = await fetch('https://api.mymemory.translated.net/get?' + params, {
        signal: AbortSignal.timeout(4500),
      });
      if (response.status === 429) throw new Error('TRANSLATION_QUOTA');
      if (!response.ok) throw new Error('Provider unavailable');
      const data = await response.json();
      const value = data.responseData?.translatedText;
      if (Number(data.responseStatus) === 429 || data.quotaFinished === true) throw new Error('TRANSLATION_QUOTA');
      if (Number(data.responseStatus) !== 200 || !value?.trim()) {
        throw new Error('Translation unavailable');
      }
      return part.match(/^\s*/)[0] + value.trim() + part.match(/\s*$/)[0];
    }));
    output.push(...batch);
  }
  return output.join('');
}

async function translate(user, key, text, from, to, cache) {
  const hit = await cache.get(user,key).catch(()=>undefined);
  if (hit) return hit;
  const result = await freeTranslation(text, from, to);
  await cache.put(user,key,result).catch(()=>console.warn('Translation cache write unavailable'));
  return result;
}

export function translationHandler(cache = translationCache()) {
  return async (req,res) => {
    const {text,from,to} = req.body || {};
    if (typeof text!=='string' || !text.trim() || text.length>5000 ||
        !((from==='en' && to==='km') || (from==='km' && to==='en'))) {
      return res.status(400).json({message:'Provide English or Khmer text (up to 5000 characters).'});
    }
    const user = String(req.user._id);
    const key = createHash('sha256').update(JSON.stringify([user,from,to,text.trim()])).digest('hex');
    const hit = recent.get(key);
    if (hit && hit.expires>Date.now()) return res.json({translatedText:hit.value});
    try {
      if (!pending.has(key)) {
        pending.set(key,translate(user,key,text.trim(),from,to,cache).then(value=>{
          if (recent.size>=500) recent.delete(recent.keys().next().value);
          recent.set(key,{value,expires:Date.now()+1800000});
          return value;
        }).finally(()=>pending.delete(key)));
      }
      res.json({translatedText:await pending.get(key)});
    } catch (error) {
      if (error.message==='TRANSLATION_QUOTA') return res.status(429).json({code:error.message});
      res.status(503).json({code:'TRANSLATION_FAILED'});
    }
  };
}

export const translateText = translationHandler();

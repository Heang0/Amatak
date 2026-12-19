const recent = new Map();
const pending = new Map();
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

async function translate(text, from, to) {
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
      if (!response.ok) throw new Error('Provider unavailable');
      const data = await response.json();
      const value = data.responseData?.translatedText;
      if (Number(data.responseStatus) !== 200 || !value?.trim() || data.quotaFinished) {
        throw new Error('Translation unavailable');
      }
      return part.match(/^\s*/)[0] + value.trim() + part.match(/\s*$/)[0];
    }));
    output.push(...batch);
  }
  return output.join('');
}

export const translateText = async (req, res) => {
  const { text, from, to } = req.method === 'POST' ? req.body : req.query;
  if (typeof text !== 'string' || !text.trim() || text.length > 5000 ||
      !['en:km', 'km:en'].includes(from + ':' + to)) {
    return res.status(400).json({ message: 'Provide English or Khmer text (up to 5000 characters).' });
  }
  const key = JSON.stringify([req.user?._id, from, to, text.trim()]);
  const hit = recent.get(key);
  if (hit && hit.expires > Date.now()) return res.json({ translatedText: hit.value });
  try {
    if (!pending.has(key)) {
      pending.set(key, translate(text.trim(), from, to).then(value => {
        if (recent.size >= 500) recent.delete(recent.keys().next().value);
        recent.set(key, { value, expires: Date.now() + 30 * 60_000 });
        return value;
      }).finally(() => pending.delete(key)));
    }
    res.json({ translatedText: await pending.get(key) });
  } catch {
    res.status(503).json({ message: 'Translation unavailable. Please try again.' });
  }
};

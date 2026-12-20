import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createHmac } from 'node:crypto';
import { sql } from '../db/index.ts';
import { validPassword, revokeAll } from '../utils/generateToken.js';

const audience = 'amatak-password-reset';
const issuer = 'amatak-api';
const key = user => createHmac('sha256', process.env.JWT_SECRET)
  .update(JSON.stringify([audience, user.id, user.email, user.password])).digest();

function makeLink(user, english) {
  const token = jwt.sign({}, key(user), {
    algorithm: 'HS256', audience, issuer, subject: user.id, expiresIn: '15m'
  });
  return 'https://amatak-kh.site' + (english ? '/en' : '') + '/login/reset#' + token;
}

export function recoveryHandlers(database = sql, send = fetch) {
  async function deliver(email, english) {
    const [user] = await database`select id,email,password from public.users
      where role='store_admin' and email=${email} and password is not null`;
    if (!user) return;
    const link = makeLink(user, english);
    const subject = english ? 'Reset your Amatak password' : 'កំណត់ពាក្យសម្ងាត់ Amatak ឡើងវិញ';
    const note = english
      ? 'This link expires in 15 minutes. If you did not request it, ignore this email.'
      : 'តំណនេះនឹងផុតកំណត់ក្នុងរយៈពេល ១៥ នាទី។ បើអ្នកមិនបានស្នើសុំទេ សូមមិនអើពើនឹងអ៊ីមែលនេះ។';
    const response = await send('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(10000),
      headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: process.env.RESET_EMAIL_FROM, to: [user.email], subject,
        text: subject + '\n\n' + link + '\n\n' + note,
        html: `<p><a href="${link}">${subject}</a></p><p>${note}</p>` })
    });
    if (!response.ok) console.error('Reset email rejected', response.status);
  }

  function forgotPassword(req, res) {
    const email = req.body?.email;
    if (typeof email !== 'string' || email.length > 254 || !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(email))
      return res.sendStatus(400);
    if (!process.env.RESEND_API_KEY || !process.env.RESET_EMAIL_FROM || !process.env.JWT_SECRET)
      return res.sendStatus(503);
    // Respond independently of account existence and provider latency.
    res.sendStatus(202);
    void deliver(email, req.body.locale === 'en').catch(() => console.error('Reset email failed'));
  }

  async function resetPassword(req, res) {
    const { token, password } = req.body || {};
    if (!validPassword(password) || typeof token !== 'string' || token.length > 1024) return res.sendStatus(400);
    try {
      // Decode only to locate the signing key. Verify before changing anything.
      const id = jwt.decode(token)?.sub;
      if (typeof id !== 'string' || !id || id.includes('\0')) return res.sendStatus(400);
      const [user] = await database`select id,email,password from public.users
        where role='store_admin' and id=${id} and password is not null`;
      if (!user) return res.sendStatus(400);
      jwt.verify(token, key(user), { algorithms: ['HS256'], issuer, audience, subject: id, maxAge: '15m' });
      const hash = await bcrypt.hash(password, 12);
      const changed = await database.begin(async tx => {
        // Compare the previous hash so concurrent submissions cannot both succeed.
        const rows = await tx`update public.users set password=${hash}, updated_at=now()
          where id=${id} and role='store_admin' and email=${user.email} and password=${user.password} returning id`;
        if (!rows.length) return false;
        await revokeAll(id, tx);
        return true;
      });
      return res.sendStatus(changed ? 204 : 400);
    } catch (err) {
      if (err instanceof jwt.JsonWebTokenError) return res.sendStatus(400);
      console.error('Password reset failed');
      return res.sendStatus(500);
    }
  }

  return { forgotPassword, resetPassword };
}

export const { forgotPassword, resetPassword } = recoveryHandlers();

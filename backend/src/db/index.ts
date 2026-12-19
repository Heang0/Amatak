import 'dotenv/config';
import { readFileSync } from 'node:fs';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from './schema.ts';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error('DATABASE_URL is not configured');
}

const production = process.env.NODE_ENV === 'production';
const url = new URL(databaseUrl);
const supabase = url.hostname.endsWith('.pooler.supabase.com');
if (production || supabase) {
  url.searchParams.delete('sslmode');
  url.searchParams.delete('ssl');
}
const client = postgres(url.toString(), {
  prepare: false, max: 10, idle_timeout: 30, connect_timeout: 10,
  ...((production || supabase) && { ssl: {
    rejectUnauthorized: true,
    ...(supabase && { ca: readFileSync(new URL('../../prod-ca-2021.crt', import.meta.url)) }),
  } }),
});

export const db = drizzle(client, { schema });
export { client as sql };

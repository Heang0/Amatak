import { db, sql } from '../db/index.ts';

const connectDB = async () => {
  await sql`select 1`;
  if (process.env.NODE_ENV === 'production' || process.env.PERSIST_SESSIONS === 'true') await sql`select sid from private.amatak_sessions limit 0`;
  console.log('PostgreSQL (Supabase) connected');
  return db;
};

export default connectDB;

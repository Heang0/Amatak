import 'dotenv/config';
import postgres from 'postgres';

const sql = postgres(process.env.DATABASE_URL, { prepare: false, connect_timeout: 12 });
const migrationSql = process.env.DIRECT_URL
  ? postgres(process.env.DIRECT_URL, { prepare: false, connect_timeout: 12 })
  : null;

try {
  const [status] = await sql`
    select
      to_regclass('private.amatak_sessions') is not null as sessions_table,
      to_regclass('private.payment_events') is not null as payment_events_table
  `;
  const [role] = await sql`select current_user`;
  const privateGrants = await sql`
    select table_name, privilege_type
    from information_schema.role_table_grants
    where grantee = current_user
      and table_schema = 'private'
    order by table_name, privilege_type
  `;
  console.log({ ...status, currentUser: role.current_user, privateGrants });

  if (migrationSql) {
    try {
      const migrations = await migrationSql`
        select id, created_at
        from drizzle.__drizzle_migrations
        order by created_at desc
        limit 10
      `;
      console.log({ migrations });
    } catch (error) {
      console.log({ migrationLog: 'unavailable', code: error.code });
    } finally {
      await migrationSql.end();
    }
  }
} finally {
  await sql.end();
}

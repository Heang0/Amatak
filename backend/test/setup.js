// Keep tests independent from the developer's database and bot.
process.env.NODE_ENV='test';
process.env.DATABASE_URL='postgres://localhost:1/unused';
process.env.TELEGRAM_BOT_TOKEN='';
process.env.PERSIST_SESSIONS='false';
process.env.MFA_SECRETS='{}';
process.env.DISABLED_USER_IDS='';

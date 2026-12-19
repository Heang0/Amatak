# Amatak security rollout

## Before production

1. Use Node 22.24 or a supported newer compatible release. Run npm ci and npm test in backend. Run the frontend type check and resolve outstanding theme diagnostics before release.
2. Back up PostgreSQL and verify a restore in staging. Use a separate migration account for DIRECT_URL. Confirm the Drizzle journal matches the existing schema before running npm run db:migrate. Migration 0002 adds private sessions and payment history triggers. Never replay baseline migrations on existing tables.
3. Use a dedicated non-owner role for DATABASE_URL. Grant schema usage on private and SELECT, INSERT and UPDATE on private.amatak_sessions to that role. Grant only required public table operations. Keep private out of Supabase exposed schemas. Restrict anonymous and authenticated Data API grants and validate RLS with separate merchants in staging. Application ownership filters still matter when the server uses a privileged database role.
4. Require TLS at Supabase and supply NODE_EXTRA_CA_CERTS if needed for the issuing CA. Use an HTTPS frontend and API on the same site. A custom storefront domain needs a same-site API proxy for Strict cookies. Forward the exact browser origin and preserve webhook bodies. Keep proxy routes inaccessible directly if TRUST_PROXY_HOPS is positive.
5. Set production secrets in the hosting secret manager. Never copy local secrets or commit them. Deploy the API and frontend together. Existing sessions require fresh sign-in.

## Settings

- NODE_ENV=production
- ALLOWED_ORIGINS holds comma-separated exact HTTPS origins without paths or trailing slashes. Include approved merchant domains individually.
- TRUST_PROXY_HOPS defaults to 0. Match the actual trusted proxy chain.
- JWT_SECRET needs at least 32 random bytes. MERCHANT_KEY_BASE64 needs a separate random 32-byte key encoded as Base64. Back up the encryption key securely before accepting merchant keys. Losing it prevents decryption.
- MFA_SECRETS is a JSON object mapping user IDs to distinct Base32 TOTP secrets. Provision each superadmin privately in an authenticator before release. Use 6 digits and 30-second intervals. Merchants can opt in through administrator provisioning. Test recovery with a second authorized administrator. DISABLED_USER_IDS is a comma-separated denylist. Revoke existing sessions when changing account access or MFA.
- Configure payment, Google, Telegram and Cloudinary credentials independently per environment. Set CUTLUY_WEBHOOK_SECRET and verify the callback destination. Retire obsolete Mongo credentials after checking remaining scripts.
- PERSIST_SESSIONS=true enables database sessions in staging or development after migration. Production always uses PostgreSQL. Default development sessions end at process restart.

## Migration and verification

Run npx tsx scripts/seal-merchant-keys.js in staging with the target encryption key. It reports a count without displaying secrets. Add --apply only after verifying the backup and target. Repeat the dry run to verify zero pending keys. Keep the same encryption key across instances. Old applications cannot use encrypted values directly.

Test login, token renewal after 15 minutes, logout, password change, disabled users, Google, Telegram, merchant isolation and image uploads. In provider sandbox tests verify CutLuy status includes id, reference_id, amount and currency. Reconcile late payments against cancelled orders manually. Check private.payment_events and provider records before fulfilling orders. Refunds need provider-side reconciliation.

Monitor request IDs, failed sign-ins, 429 and 5xx rates, payment mismatches and database pool saturation. Configure centralized logs with sensitive fields excluded. Configure shared rate limiting before scaling beyond one API instance. Schedule expired session pruning under an approved retention policy. Review orphaned Cloudinary assets against active references before removal.

If rollout fails, stop writes, preserve payment records, reconcile provider activity and restore the tested compatible application and database backup together. Do not drop audit records or reset encryption keys as a rollback shortcut.

## Local rollout record, 19 December 2026

The linked Supabase project already had 0002. Applied 0003_runtime_access and checked public and private permissions. Direct anon and authenticated access to the 14 application tables is denied. The trusted Express runtime has a shared role across merchants. Ownership checks in the application remain essential. Keep DIRECT_URL restricted to migration and backup jobs.

### Windows

- The task named Amatak encrypted database backup runs daily at 02:00 local time under the current user's interactive Windows profile. Windows can run missed jobs when the account is available. Docker Desktop, internet and the same Windows profile are required. Keep the workspace path stable.
- Backups cover public, private and drizzle. They omit Supabase-managed Auth, Storage objects, DB roles and grants. The original manual .dump remains plaintext. Never share the backups directory or add it to Git.
- Daily files use AES-256-GCM. Their random encryption key is protected with Windows DPAPI in %LOCALAPPDATA%\AmatakSecurity\backup.dpapi. Losing the Windows profile or key can make backups unrecoverable. Keep an independent secure recovery backup. Review disk usage since no old archives are automatically deleted.
- From backend, run powershell.exe -NoProfile -File .\scripts\daily-backup.ps1 -RestoreTest to test a fresh snapshot in isolated PostgreSQL. Recreate roles and grants separately for real recovery.
- Desktop notifications and logs in %LOCALAPPDATA%\AmatakSecurity cover backup failures, permission drift and local API thresholds. For the deployed server, connect a monitored log destination or set SECURITY_ALERT_CHAT_ID for an approved private Telegram destination.

### Pending deployment

1. Complete local MFA enrollment in the private terminal. If closed, run node scripts/enroll-admin.mjs from backend. Never share the setup key. After code verification restart the API and run node scripts/prepare-render.mjs. The ignored .env.production.local is a secret draft. Confirm the origin and proxy hop count, use independent production provider credentials, and compare existing settings before applying. Keep the database encryption key consistent for any shared encrypted records.
2. Connect the intended Render service. Verify its domain and set the frontend NEXT_PUBLIC_API_URL to the confirmed HTTPS API origin with no trailing slash. The Next.js auth rewrite keeps refresh cookies first-party. Deploy the backend and frontend together and verify all login methods. Do not deploy the draft before enrollment.
3. After obtaining a domain, verify it with Render and Vercel before enabling Cloudflare proxying. Use Full (strict) TLS, bypass caching for authenticated API paths, restrict direct origin access, and test webhooks before enabling challenges. Update ALLOWED_ORIGINS and OAuth origins.

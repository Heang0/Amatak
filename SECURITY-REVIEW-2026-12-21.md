# Amatak security review — 21 December 2026

## Follow-up — local Priority 1 changes

The findings below this update document the original baseline. The latest full npm audits of the frontend and backend project lockfiles each returned zero flagged packages. Both lockfiles passed offline clean-install dry runs. The Next.js production build passed, as did 40 isolated backend tests, including a new customer/merchant cookie isolation and logout test.

- Upgraded Next.js to 16.5.3, React to 19.3.1, Cloudinary to 2.12.0, Multer to 2.5.0 and the Telegram client to 2.5.0. The Bakong SDK now resolves a newer Axios dependency. The legacy Drizzle helper uses a newer esbuild override. Recheck these overrides when updating either parent.
- Browser access tokens now stay in memory. Merchant and customer refresh cookies use separate names. Ship the backend before the frontend and expect existing shoppers to sign in again. Profile/session restoration depends on the same-origin auth rewrite.
- The raw archive was encrypted with Windows CurrentUser DPAPI, verified against the original, and the plaintext file removed. To restore this one archive on the original Windows profile, run `powershell.exe -NoProfile -File backend/scripts/protect-archive.ps1 -Restore` from the repository root. This recreates a plaintext dump without overwriting an existing one. Protect it during the restore and retire it afterward. This copy depends on the Windows profile. The separate scheduled backups were left unchanged.
- Runtime logs were removed from the Git index and remain on disk. This does not rewrite commit history. A GitHub Actions workflow now defines dependency audits, backend tests and the production build. It has not run remotely.
- The frontend adds a report-only browser content policy and same-origin frame protection. Review CSP reports and test Google login, Telegram, storefront embedding, Cloudinary uploads and payment callbacks in staging before tightening enforcement.

The six-character password policy, merchant MFA, production provider settings, Cloudflare rules, alerts and full database restore drill remain open. There was no production deployment or database migration in this follow-up.

## Original findings

**Recommendation** — Resolve the critical runtime dependency findings and verify the deployed configuration before relying on this build for production payments.

This review covers the local working tree, npm lockfiles, isolated backend tests and read-only security metadata from the database configured in the backend. The deployed commit, Render environment, Vercel headers, Cloudflare rules, live account sessions and restore process remain unverified. No live attack tests were performed. This report contains no credentials or customer records.

## 1. Runtime dependencies — highest priority

| npm audit scope | Moderate | High | Critical | Total |
|---|---:|---:|---:|---:|
| Backend runtime | 8 | 10 | 3 | 21 |
| Frontend runtime | 0 | 2 | 1 | 3 |
| Backend including development tools | 12 | 10 | 3 | 25 |
| Frontend including development tools | 12 | 7 | 2 | 21 |

The scopes overlap. Counts represent flagged package entries and can include inherited advisories. They do not establish that a specific feature is affected or that anyone accessed data. See [npm audit](https://docs.npmjs.com/cli/v11/commands/npm-audit/).

| Priority | Evidence | Recommended change and verification |
|---|---|---|
| First | Frontend locks Next.js 14.2.35. npm marked Next.js critical. The [Next.js support policy](https://nextjs.org/support-policy) lists 14.x as unsupported. | Move to a supported patched release with compatible React, next-intl and ESLint packages. Verify production builds, localized routes, domain routing, OAuth, cookie refresh, checkout and admin. |
| First | Backend locks Express 5.2.1 with proxy-addr 2.0.7. npm flagged proxy-addr as critical. | Update the compatible Express dependency tree and lockfile. Verify client address handling and rate limiting with the actual Render and Cloudflare proxy configuration. |
| First | The node-telegram-bot-api 0.67.0 dependency tree includes request 2.88.2 and its nested form-data 2.3.3. Both were flagged critical. Another copy of form-data is 4.0.6. | Upgrade or replace the dependency path that retains request. Recheck the resolved tree and test Telegram login, order alerts and group linking. |
| Next | High direct backend findings include bakong-khqr, cloudinary, multer and multer-storage-cloudinary. | Review actual imports, remove unused dependencies, update compatible packages together, and rerun upload and payment tests. npm proposed some major changes and a lower bakong-khqr version. Avoid bulk forced fixes. |

Run `npm audit --omit=dev` and `npm audit` in each project after remediation. Keep the new lockfiles and verify the deployed versions. Add CI checks for backend tests, frontend type-checking, linting and dependency review. No GitHub Actions workflow was tracked. The frontend config skips linting during builds.

## 2. Accounts and sessions

- **Password policy.** The current rule requires six characters with a number and symbol in backend/src/utils/generateToken.js and frontend/src/lib/passwordPolicy.ts. Raise the minimum for single-factor accounts to 15 characters, allow passphrases and screen common compromised passwords. Review the current 72-byte limit with Khmer input. Keep frontend, registration and reset validation consistent. See [OWASP authentication guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html).
- **Browser storage.** Both frontend/src/lib/store/useAuthStore.ts and useCustomerAuthStore.ts persist user objects containing tokens. Move access tokens to memory, persist only necessary non-sensitive display state and restore sessions through the existing HttpOnly refresh flow. Verify merchant and shopper sessions separately, including logout, refresh, password reset and account switching. The customer store logout action itself only clears browser state. Verify server revocation at all logout entry points. See [OWASP browser storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html).
- **Existing controls.** The backend uses 15-minute access tokens, refresh rotation, server-side revocation, production Secure/HttpOnly cookies, and a production MFA requirement for superadmins. A local production configuration contains an MFA setting. Confirm enrollment for every actual superadmin and test recovery on Render.
- **Browser policy.** frontend/next.config.mjs defines HSTS, nosniff, permissions and referrer headers. No frontend CSP or frame-ancestor policy was found in the inspected app configuration. Check response headers at the deployed edge before changing anything. Start with [CSP report-only](https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html), including Google sign-in, Telegram, images and payment flows in compatibility checks.

## 3. Database, payment and merchant separation

The configured database had 12 public and six private tables. All 18 had row-level security enabled. Neither anon nor authenticated had SELECT, INSERT, UPDATE or DELETE grants on these tables. The connected runtime role lacked superuser, BYPASSRLS and CREATEROLE privileges. Stock history and translation cache tables exist.

The application uses a shared backend role. Merchant separation still depends on authenticated ownership checks in the API. The review did not individually verify every policy, view, function, storage bucket or endpoint. See [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security).

All 39 isolated backend tests passed. Coverage includes merchant ownership, password recovery, MFA, refresh rotation, session revocation, migrations, tenant filters, payment replay, upload validation and Telegram authentication. Retain these tests and add cross-merchant fixtures whenever a new merchant endpoint is introduced. Verify live payment configuration through the provider's test environment before release.

## 4. Secrets, logs and backups

- Git ignores secret.txt and the specific local .env files checked. No commits for secret.txt, backend/.env, backend/.env.production.local or frontend/.env were found in available local refs. This is a path check and cannot certify every historical file or remote copy.
- Git tracks backend.log, backend.err.log, frontend.log and frontend.err.log. A limited pattern check found no matching credentials or email addresses in their current contents. Add log patterns to .gitignore and stop tracking those files while preserving local copies. Expand ignore rules for future environment variants while keeping sanitized examples. Move real secrets from plaintext notes into a password manager. If exposure is confirmed, [revoke or rotate affected credentials first](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository).
- **Protect the raw database backup.** Five local .enc files and one .dump file were present. Only the first five bytes of the dump were inspected. Its PGDMP header identifies a standard PostgreSQL archive without an outer file-encryption layer. Disk encryption and filesystem permissions were not verified. Restrict access immediately, then verify an encrypted copy before retiring the raw archive. The latest observed .enc file was dated 21 December. File presence alone does not verify encryption, completeness, scheduling or recovery. Confirm a separate backup location and restore to an isolated database. Record the recovery time and compare schema and record counts. Keep recovery keys separate.
- Free product translation submits selected text to third-party services. Keep sensitive customer data and credentials out of product translation fields. Review retention and deletion for cached translations.

## 5. Production checks still open

1. Match deployed versions with the reviewed commit and lockfiles. Check Render production mode, allowed HTTPS origins, webhook verification, database role, MFA and secret configuration without copying their values into tickets.
2. Verify Cloudflare proxy status for supported domains, Full (strict) TLS, firewall rules, origin access restrictions and rate limits. Check expected login, checkout and webhook traffic after changes. Application rate limits alone cannot guarantee DDoS protection.
3. Confirm security notifications reach a monitored destination. The two local backend environment files checked did not contain a populated SECURITY_ALERT_CHAT_ID. Confirm actual Render alert routing independently. Test delivery with a benign event and record who responds.
4. Verify scheduled backup success and perform the isolated restore drill. Confirm logs redact sensitive data and have defined access and retention.

# Upgrade v0.4.0 to v0.4.1 (private console)

Stop only the local Node server (Ctrl+C). The installer preserves `.env`, `.runtime`, `.git`, dependencies and Worker storage. It checks original file hashes, backs up replaced source and aborts on unexpected local changes. Do not overwrite local secrets. No provider changes or registry migration are required for this upgrade.

From the existing project root run the downloaded upgrade installer, then:

```cmd
npm run console:password
npm test
npm start
```

Open `.env` privately to retrieve the new DASHBOARD_PASSWORD; do not use the engine key as the password. In a second CMD window from the project folder:

```cmd
npm run verify:console
npm run verify:keys
```

Open http://127.0.0.1:8017/ in a private window, sign in, enter ENGINE_API_KEY and check existing key list. No raw keys can be recovered from the registry; saved application keys still work. Sign out and confirm the login page returns. Expected 57 automated tests, 8 live console checks, 12 key management checks (no inference). The console verifier requires matching credentials in `.env` and the target environment.

## Existing Cloudflare Worker

Keep the same Worker name, QUOTA binding, class, migration tag and object identity. This update changes no provider secrets or app keys. In a fresh CMD from the project root:

```cmd
set "CLOUDFLARE_API_TOKEN=" & set "CF_API_TOKEN=" & set "CLOUDFLARE_API_KEY=" & set "CF_API_KEY=" & set "CLOUDFLARE_ACCOUNT_ID=" & set "CF_ACCOUNT_ID="
echo # Deployment only>"%TEMP%\bloomcore-wrangler.env"
npx wrangler whoami --env-file "%TEMP%\bloomcore-wrangler.env"
npx wrangler deploy --dry-run --env-file "%TEMP%\bloomcore-wrangler.env"
```

Confirm account, then deploy the password secret **only** and deploy the new code. Paste the new dashboard password when prompted, not the admin key. Do not regenerate existing keys or run prepare:cloud on an existing working Worker. The secret update may create a new deployment of the previous code before the code deploy; verify immediately after final deployment.

```cmd
npx wrangler secret put DASHBOARD_PASSWORD --env-file "%TEMP%\bloomcore-wrangler.env"
npx wrangler deploy --env-file "%TEMP%\bloomcore-wrangler.env"
```

Use the actual URL printed by Wrangler:

```cmd
set "BLOOM_VERIFY_URL=https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev"
curl "%BLOOM_VERIFY_URL%/health"
npm run verify:console
npm run verify:keys
set "BLOOM_VERIFY_URL="
del "%TEMP%\bloomcore-wrangler.env"
```

Open in an InPrivate browser; password form must appear before dashboard. A separate app bearer key should still work. Verify actual hosted inference separately when free eligibility is confirmed. If password is missing, v0.4.1 returns 503 for console routes but preserves API functionality. Do not roll back to publicly readable v0.4.0 without accepting that consequence; prefer fixing password configuration. For password rotation update local `.env` and hosted secret separately. Session expiry is 30 minutes; rotating password or engine key invalidates existing sessions. Sign out on shared computers.

## Git review

Stage only the changed source/docs after tests; run `npm run audit:release`, inspect diff and commit/push privately. Do not commit `.env`, `.runtime` or backup files. The repo stays private until full history/identity, secrets, licensing and security review is complete. No new billing, no deployment performed by this package itself.

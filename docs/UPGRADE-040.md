# Upgrade from the maintainer's v0.3.1 commit

This package is based on 1a39426a3c4cc509b98d4d79aef31468d31414ab. Stop Node with Ctrl+C in its running terminal; use CMD in your existing repository. Do not regenerate the engine key or run setup over the installation. Do not delete the Worker or its Durable Object. Installer copies only changed source and docs, checks the baseline file content (ignores CRLF differences), backs up replaced files to a private temporary folder, preserves `.env`, `.runtime`, `.git`, `node_modules`, and rolls back on copy failure. If local source differs, installer stops instead of overwriting. A full clean source copy is included in `payload/`.

## Local

```cmd
npm test
npm run services
npm start
```

Second CMD in repository:

```cmd
npm run verify:keys
npm run diagnose
npm run verify -- local
```

## Cloudflare

Existing Worker: use existing OAuth and deployment environment override, not the inference API token. No need to re-upload provider secrets for a code-only upgrade. Keep the same Worker name and Durable Object binding/class/migration. Review account's Free plan. From CMD:

```cmd
set "CLOUDFLARE_API_TOKEN=" & set "CF_API_TOKEN=" & set "CLOUDFLARE_API_KEY=" & set "CF_API_KEY=" & set "CLOUDFLARE_ACCOUNT_ID=" & set "CF_ACCOUNT_ID="
echo # Deployment only>"%TEMP%\bloomcore-wrangler.env"
npx wrangler whoami --env-file "%TEMP%\bloomcore-wrangler.env"
npx wrangler deploy --dry-run --env-file "%TEMP%\bloomcore-wrangler.env"
```

If these succeed and account is correct, run `npx wrangler deploy --env-file "%TEMP%\bloomcore-wrangler.env"`. Review emitted URL and verify runtime. Do not pass `--secrets-file` unnecessarily. Check secret names in dashboard if configuration fails; never print contents. In CMD:

```cmd
set "BLOOM_VERIFY_URL=https://bloomcore-ai.pixelpetalsoftware.workers.dev"
npm run verify:keys
npm run verify -- cloud --confirm-free
```

If your hosted admin differs from `.env`, use a separate private verification working copy with the correct admin key; never transmit secrets to an untrusted URL. No new paid service enabled. Test a generated hosted cloud-only key from an app backend. Save a private registry backup (`npm run registry -- export`) before migration/downgrade. Confirm persistence by redeploying with a disposable test key and checking that it still works, then revoke. Do not attempt a rollback to v0.3.1 without reconciling the registry and disabling traffic first. A rollback can otherwise revive revoked legacy credentials.

## Optional audio/translation

Check provider account rate limits and billing first. The model catalogue does not prove free access. Groq Orpheus English currently accepts up to 200 chars per request: https://console.groq.com/docs/text-to-speech/orpheus . Transcription and speech opt-ins are separate; old `ENABLE_CLOUD_AUDIO` applies only if individual flag missing. For local testing privately edit `.env`, restart. For hosted testing use `npx wrangler secret put ENABLE_CLOUD_TRANSCRIPTION --env-file "%TEMP%\bloomcore-wrangler.env"` and/or `ENABLE_CLOUD_TTS` (type `true` only after confirming free eligibility); `false` disables explicitly. `ENABLE_CLOUD_TRANSLATION` enables dedicated M2M100 separately. Then `npm run verify -- optional --confirm-free`. Disable unavailable/paid routes. Check usage/cost in dashboards; gateway caps are request counts, not a spend guarantee. Default flags remain off. Audio test uses synthetic recording; never send personal speech without consent.

## Git publication

After local checks, `git status --short`, `git add -u`, `git add src/models/types.ts src/models/key-registry.ts src/services/worker-registry.ts scripts/verify-keys.mjs scripts/registry-transfer.mjs tests/worker-keys.test.ts docs/UPGRADE-040.md`, `npm run audit:release`, `git diff --cached --name-only`, `git diff --cached --stat`. Review entire diff for secrets. Commit/push only if clean. The repository stays private pending full security/history and licensing review. MIT is a suggested code licence only, not applied here; external services/model weights retain their own terms. No public credential issuance, no unattended deployment of PRs. Rotate any exposed credentials. No new infrastructure account or domain required.

# v0.4.0 verification

Run `npm test` (47 automated checks). `npm run verify:keys` runs 12 HTTP checks without provider inference, using a disposable key and cleaning it up. For hosted verification set BLOOM_VERIFY_URL to the exact trusted HTTPS origin. If cleanup fails, revoke the printed test application ID manually. Tests cover a simulated transactional Durable Object, not real Cloudflare storage. Test live create/list/rotate/revoke; create a separate temporary key, redeploy the same Worker, confirm the key still works, then revoke. Wait for quota reset if necessary; never delete quota records to bypass limits. Review costs in each provider dashboard. Run `npm run verify -- local`, `npm run verify -- cloud --confirm-free`, and `npm run verify -- optional --confirm-free` independently. Optional disabled routes are skipped, not passed. Inspect audio and translation quality separately.

# Verification checklist

1. `npm test` must pass. Start engine, `curl http://127.0.0.1:8017/health` must return OK. An unauthenticated `/v1/models` must return 401.
2. Dashboard: paste engine key privately. Local chat test, English to French/Chinese translation, then a short non-sensitive recording. Verify actual provider and model in output. If 503, inspect local services, Python path, and cache. A download is not proof of model operation.
3. Enable cloud only after confirming account terms/free quotas. Send harmless short chat and translation prompts. Check provider dashboards for usage and zero charges. Do not intentionally exhaust free quotas to test fallback; mocks cover it.
4. Optional Groq audio/M2M100: confirm free eligibility before enabling. Test actual results, including duration, language and output. Never send a confidential interview or novel by default.
5. Worker: deploy to free account and check unauthenticated API gives 401, authenticated chat works, no local mode, quota response on limit, no secrets in response/logs. Verify Durable Object state persists across invocations. Review dashboard and Worker plan for charges.
6. Before release: add static TS checks, lock dependencies, multi-tenant identity, app-specific quotas, abuse protection, independent security review, secret scan (including Git history), licence check, full deployment tests, rollback rehearsal, docs for Linux/macOS, integrations and migration. Do not publish before all necessary checks pass.

## 0.2.0 performance checks
Run `npm test` (29 tests), then `npm start`. Test each profile in Private local using a short prompt, then enable Stream chat response and confirm text appears progressively. Check Provider health / timings. Select a specific cloud chat route and probe only after confirming free account eligibility; use short synthetic text. Test translation and audio separately. For streaming, require a final done event. Do not deliberately send confidential data to cloud. Test the deployed Worker independently; local inference is unavailable on it.

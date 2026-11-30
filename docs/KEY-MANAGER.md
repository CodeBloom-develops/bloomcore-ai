# Application API key manager (0.4.0)

Use the local console at http://127.0.0.1:8017 or your deployed HTTPS console. Sign in with DASHBOARD_PASSWORD, then enter the administrator ENGINE_API_KEY privately. The server withholds the dashboard until login; all management operations still require the administrator key server-side. App keys cannot administer or access provider health. Never share admin/provider/app secrets in public source, mobile apps, browser JS, or screenshots.

Enter a unique application ID of 1–40 lowercase letters, digits, hyphens or underscores; `admin` is reserved. Choose permissions (chat, translation, transcription, speech), and mode. Hosted new keys are cloud-only; local Node allows local, cloud, or both. Click **Get API key for an app**. Show, hide or copy the secret immediately; clearing it does not revoke it. Secret cannot be retrieved again. Click **Manage existing keys** to list IDs and permissions, rotate (old key becomes invalid immediately, same ID and quota), or revoke. In-flight requests are not interrupted. Max 50 keys per installation. The quota is 4 requests/minute and 50/day per app, plus gateway/provider limits, fixed by the current policy; rotation does not reset counters. The counters count API requests, not tokens or money.

Local registry uses SHA-256 hashes in private `.env` (atomic replace); Worker registry uses the existing installation SQLite Durable Object. The initial deployment imports the legacy APP_KEYS_JSON once when a registry operation succeeds. Subsequent changes to APP_KEYS_JSON do NOT overwrite hosted keys. Local/hosted keys created after this import are independent; a local-only legacy key does not gain cloud permissions. A successful create/rotate/revoke needs no redeploy. A redeploy using the same Worker name, QUOTA binding, class and object ID preserves registry and quota state. Never delete the Durable Object namespace. Backup before downgrade; v0.3.1 does not recognize keys newly generated online and could accept revoked legacy keys from its old seed. Disable traffic before rolling back and reconcile the old secret registry first.

## Integration
Backend environment (replace placeholders):

```dotenv
BLOOMCORE_BASE_URL=https://your-worker.workers.dev
BLOOMCORE_API_KEY=your-generated-app-key
```

```js
const response = await fetch(process.env.BLOOMCORE_BASE_URL + '/v1/chat/completions', {
  method:'POST', headers:{Authorization:'Bearer '+process.env.BLOOMCORE_API_KEY,'Content-Type':'application/json'},
  body:JSON.stringify({model:'bloomcore', mode:'cloud', profile:'fast',messages:[{role:'user',content:'Hello'}]})
});
if (!response.ok) throw new Error('BloomCore HTTP '+response.status);
const result = await response.json();
```

Use local base URL and mode `local` for private offline work. Cloud consent must be handled by the app. Enforce end-user auth and per-user rate limits in the app backend; do not proxy arbitrary requests publicly.

## Admin endpoints
- GET /v1/admin/keys — redacted metadata, admin only
- POST /v1/admin/keys — JSON `{id,tasks,modes}`, secret once
- POST /v1/admin/keys/:id/rotate — secret once
- DELETE /v1/admin/keys/:id — revoke
- GET /v1/admin/keys/backup — sensitive hash-only migration export; admin only, never cache or publish

## Portable migration
Set BLOOM_VERIFY_URL to the exact trusted hosted origin, run `npm run registry -- export`. The file `.runtime/registry-backup.json` is private and not overwritten if it exists. Transfer securely to the future Node server. Stop that server, ensure a private `.env` exists, place file at the same path and run `npm run registry -- import-local --server-stopped`. Identical entries are allowed; conflicts or invalid data fail before writing. Existing application secrets still work, subject to unchanged permissions; provider keys and admin key need separate provisioning. The import is a merge, not a sync or revocation replay; use a clean registry for a full migration, verify no stale revoked keys, and cut traffic over only after testing. Quota history is not imported; do not run both installations against the same provider account during cutover without coordinating limits. HTTPS reverse proxy, firewall, persistent disk, production auth, backups and DNS are separate steps. Do not expose the Node loopback port directly.

# Application API key manager (0.3.1)

Start BloomCore on the local Node.js server. Open http://127.0.0.1:8017, enter your master engine key, and use **Application API keys**. The key manager is not exposed on the Cloudflare Worker. Do not expose the local admin server to the internet.

Choose a unique lowercase application ID (1–40 letters, digits, underscores or hyphens, excluding `admin`), select permitted tasks and processing modes, and click **Get API key for an app**. Examples: `intervia`, `novel-translator`, `voice_note_taker`. Spaces, uppercase letters and other punctuation are invalid. The new key is masked initially; use **Show key** / **Hide key** and **Copy API key**. If clipboard access is unavailable, the console selects the revealed key so you can press Ctrl+C. The registry refreshes automatically after creation. Clearing the displayed key does not revoke it. Copy the new key before clearing it. It is not recoverable from BloomCore. No restart is required for GUI changes. Choose **Manage existing keys** to list IDs and permissions, or revoke an existing key. Revocation applies to subsequent requests; it does not interrupt an already-running response. To rotate, revoke and generate a new key with the same ID. Existing v0.3.0 keys remain valid. A maximum of 50 keys is supported. Each app uses the existing 4 requests/minute, 50/day quota as well as the gateway limits. Cloud permission is not permission to spend money and does not enable optional providers.

The registry is stored as SHA-256 hashes in APP_KEYS_JSON in your private `.env`, with atomic replacement of the file. Protect `.env` with normal OS permissions; the file also contains your provider secrets. Do not share or commit it. Do not edit `.env` or run the older CLI key generator concurrently with the running server; stop the server first, make CLI changes, and restart. Existing CLI changes require restart. GUI changes do not automatically sync to other installations. For a deployed Worker, publish the updated APP_KEYS_JSON using a trusted administrator's Wrangler secret workflow (see RELEASE.md); revocations do not propagate until you update that secret. Prefer separate local and cloud registries/keys. Do not expose the master engine or application key in client JavaScript, a mobile bundle, public source or screenshots. Use an application backend and user authentication.

Backend environment example (replace placeholders locally):

```dotenv
BLOOMCORE_BASE_URL=http://127.0.0.1:8017
BLOOMCORE_API_KEY=your-generated-app-key
```

```js
const response = await fetch(process.env.BLOOMCORE_BASE_URL + '/v1/chat/completions', {
  method: 'POST',
  headers: { Authorization: 'Bearer ' + process.env.BLOOMCORE_API_KEY, 'Content-Type': 'application/json' },
  body: JSON.stringify({ model: 'bloomcore', mode: 'local', profile: 'fast', messages: [{role:'user', content:'Hello'}] })
});
if (!response.ok) throw new Error('BloomCore HTTP ' + response.status);
const data = await response.json();
```

Local HTTP API: GET /v1/admin/keys, POST /v1/admin/keys (JSON `{id,tasks,modes}`), DELETE /v1/admin/keys/:id. Master key only. Creation returns the secret once, listings omit even the hash. An application key has no administration access. The UI is served by the existing console and uses no external scripts.

Known remaining work: Faster Whisper actual transcription failure on Windows, optional cloud audio, deployment and Git audit. This update does not change speech providers or claim production readiness.

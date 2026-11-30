# BloomCore AI

**CodeBloom Studio · 0.4.0 · private development preview**

Free-first, self-hostable AI gateway. One server API for compatible cloud and local models. Not unlimited free AI, not a public hosted API, and not yet a stable release. Source licence pending review; do not redistribute until approved.

## Windows CMD quick start

Requires Node.js 22.16+ (26 works in principle), Git for version control, and optional running Ollama/LibreTranslate and Faster Whisper. Extract the ZIP outside OneDrive. Open CMD in the extracted `bloomcore-ai` directory. No npm install is required for local operation.

```cmd
npm run setup && npm test && npm start
```

`setup` imports only known provider credential fields from `%USERPROFILE%\CodeBloom-AI-Resources\cloud-api-keys.env` if present, generates an engine key and writes an ignored `.env`. It never prints keys or replaces an existing `.env`. Open `notepad .env` privately and copy only ENGINE_API_KEY into the dashboard at http://127.0.0.1:8017. Choose Private local for confidential content. Start Ollama and the existing LibreTranslate Docker container first. If the Python path differs, set WHISPER_PYTHON to the existing venv python.exe. Keep CMD open; Ctrl+C stops the engine. Never expose the local port or Ollama to the internet.

## Cloud mode

Confirm Gemini, Groq, Cloudflare accounts remain on free plans without paid billing; OpenRouter key has a $0 limit and routes only to `openrouter/free`. Review all account quotas and data-use terms. In `.env`, set CLOUD_FREE_CONFIRMED=true only once verified. This flag is an operator assertion, not a billing verification API. Restart npm start. Select Cloud in dashboard, and send only non-sensitive test inputs. ENABLE_CLOUD_TRANSLATION=true enables the untested dedicated Cloudflare M2M100 route; ENABLE_CLOUD_TRANSCRIPTION=true enables Groq Whisper; ENABLE_CLOUD_TTS=true enables Groq English speech, independently, after verifying free eligibility. The old ENABLE_CLOUD_AUDIO is used only if the new individual flag is unset. Leave these false until ready to test. Providers can change pricing; quotas are conservative request counts, not exact token/Neuron/spend meters. Disable immediately if free status changes. No automatic local-to-cloud transfer. No paid model names accepted from clients.

## Cloudflare deployment (private API, public network address)

Use an existing Workers Free account. SQLite-backed Durable Objects are included within free limits. Do not upgrade or enable billing. The Worker runs only cloud adapters; Node services on your laptop are not reachable by the Worker. Local credentials and cloud credentials are separate from Git.

```cmd
npm install --save-dev --save-exact wrangler
npx wrangler --version
npx wrangler login
npx wrangler whoami
npm run prepare:cloud
npx wrangler deploy --secrets-file .cloud-secrets.json
```

Review login, account and free plan before deployment. Delete the temporary secret file after deployment (also after failure): `del .cloud-secrets.json`. Save the emitted HTTPS URL. Open the dashboard at the URL, select Cloud mode and enter ENGINE_API_KEY privately. If you need to disable the API immediately, revoke provider credentials and disable/delete the Worker from the dashboard. Never share the engine token with public app clients. The deployment has not been executed or verified in the authoring environment.

## API

All `/v1/*` endpoints require `Authorization: Bearer ENGINE_API_KEY`. No CORS is enabled. Call from your app backend, not public browser JavaScript or mobile app binaries. `/health` reports process status only; `/v1/models` lists configured routes, not health or model quality. The dashboard is public HTML but inference is authenticated. The master key is for administration. Scoped application keys are supported; no public multi-tenant deployment until end-user auth and production abuse controls are validated.

| Method | Path | Input |
| --- | --- | --- |
| GET | /health | none |
| GET | /v1/models | none |
| POST | /v1/chat/completions | JSON: messages, mode, max_tokens; model optional, bloomcore only; profile, route, stream |
| POST | /v1/translate | JSON: text, source, target, mode |
| POST | /v1/audio/transcriptions?mode=local | Raw WAV, MP3 or WebM (5 MiB maximum) |
| POST | /v1/audio/speech | JSON: text, mode=local or cloud; returns WAV |

Chat uses an OpenAI-like response shape, not full OpenAI protocol compatibility. Native chat streaming is implemented for Ollama, Gemini, Groq, OpenRouter and Cloudflare-compatible chat endpoints; live Cloudflare streaming needs fresh verification after upgrading. It uses BloomCore-specific SSE events, not OpenAI streaming compatibility. Tools, multipart OpenAI audio, embeddings, image and live voice APIs are not supported. Translation limit 1200 characters per request; no guaranteed literary continuity or document processing. Speech synthesis uses the installed Windows voice locally or Groq English in cloud mode. Transcription does not assess pronunciation. See [integration examples](examples/server.mjs).

## Architecture (MVC + service layer)

- `src/models/`: shared contracts, types and errors.
- `src/controllers/`: input validation, authentication and HTTP route handling.
- `src/views/`: dashboard.
- `src/services/`: adapters, routing and quotas.
- `src/adapters/`: Node HTTP and Cloudflare Worker entry points.
- `scripts/`: private configuration import and local transcription.

The Node adapter uses built-in HTTP rather than Fastify in this preview because dependencies could not be fetched during development. The core uses standard Fetch APIs so Fastify can be introduced later without replacing provider logic. Node runs TypeScript via native type stripping. Full TypeScript static checking is not configured yet. Local provider URLs are fixed loopback addresses. The Worker uses its existing SQLite Durable Object for shared request counters and persistent application key hashes; local counters persist in SQLite. Fallback on timeout, rate limit, service unavailable and model not found only, plus a task-specific unsupported-language condition. Safety refusals and invalid requests stop. Up to six attempts; no silent paid model fallback. Translation routes use dedicated translation first when enabled. Local Qwen 3B is included for development; review its model licence before commercial use. See docs/PROVIDERS.md.

## GitHub private repository

Create empty private `bloomcore-ai`, then run in project folder:

```cmd
git init -b main
git status --short --ignored
git add .
git diff --cached --stat
git diff --cached --name-only
```

Verify no `.env`, `.cloud-secrets.json`, credential, recording, cache or private identity files are staged. Configure your CodeBloom Git commit name and GitHub noreply email before committing. Then:

```cmd
git commit -m "Initial BloomCore AI MVC preview v0.3.0"
git remote add origin https://github.com/YOUR-CODEBLOOM-ACCOUNT/bloomcore-ai.git
git push -u origin main
```

Replace the repository URL with the actual private repository URL. If `origin` already exists inspect `git remote -v` before changing it. Review Git history, license obligations and security before public release. Do not commit real keys even to a private repository.

## Tests and status

`npm test` runs mocked routing, quota, security and request validation tests. These are not live provider tests. The separate local HTTP smoke test was exercised in the build environment with fake credentials. The maintainer verified v0.3.1 on Windows and deployed Cloudflare chat; v0.4.0 requires fresh live verification. Automated tests use simulated Durable Object storage, not the live Cloudflare runtime. See docs/TESTING.md. No guarantees of zero cost, production readiness or model correctness.

## Future Oracle migration

The core is portable. Host the Node adapter with a reverse proxy, HTTPS, production auth and persistent quotas; currently it binds loopback deliberately. Oracle availability and card verification are not prerequisites. A container deployment, persistent database, backup management and user auth are future milestones (BloomBase/BloomStack).

## v0.2 performance API

- `mode`: `local` or `cloud` (independent of performance). Local never fails over to cloud.
- `profile`: `fast` (default), `balanced`, or `advanced`. For text chat the local order is 1.5B/3B/7B, 3B/1.5B/7B, or 7B/3B/1.5B respectively. Cloud routes have corresponding orderings; these are preferences, not quality guarantees. Dedicated translation still comes first.
- `route`: optional exact route from `/v1/models`; only that route is attempted, no fallback. Omit for automatic routing. For transcription, use query parameters.
- `stream: true`: chat only. SSE `data:` JSON records: `{type:"delta",text,provider}`, then `{type:"done",provider,attempts,latency_ms}` or `{type:"error",status,message}`. Check the final event even on HTTP 200. Fallback only before visible text; a partial answer is not a successful response. The stream may display partial content before a provider reports a refusal. Cloudflare uses its OpenAI-compatible streaming endpoint; verify model support live.
- `GET /v1/providers/health`: authenticated configuration and observed successes/failures/latency/cooldown. `untested` is not a successful health check. Metrics are in memory, per process or Worker isolate, not global/persistent.
- `POST /v1/providers/probe`: authenticated JSON `{mode,route}` sends one short test to a configured chat provider and consumes the same quota as normal chat. No background probes or automatic cloud calls. Translation/audio health is observed from actual requests.
- Retryable failures temporarily cool down a route for 30 seconds; later requests may try it again. No health checks bypass auth, free-mode, or quotas.
- Optional timeout settings in `.env.example`, milliseconds; 1,000–600,000 for HTTP. Defaults: local 1.5B 30s, 3B 60s, 7B 120s, LibreTranslate 60s, cloud text 25s, Groq transcription 180s. Local Whisper timeout is per child/model. Each fallback has its own timeout; there is no single overall request deadline.
- JSON responses include `latency_ms` for total engine time, including fallbacks; audio responses include `X-Bloom-Latency-Ms`.

The three local Qwen models were benchmarked on the maintainer's laptop. The Qwen 3B route is enabled for development; model-specific licence terms apply. No new external provider or paid service is enabled. Streaming protocols and Cloudflare deployment need regression verification for this version.


## v0.3 consolidated release candidate
See [release checklist](docs/RELEASE.md) for setup, test order, scoped keys, security review and deployment. No provider credentials or model weights are distributed. This is not a certified production release.

## Application key management (v0.4.0)

Use **Get API key for an app** on either the local or deployed console. See [Key manager](docs/KEY-MANAGER.md) for permissions, rotation, revocation, backups and migration. The local and hosted registries are independent after one-time seeding. Use an app-scoped key in each application backend. For an existing installation, follow [v0.4 upgrade instructions](docs/UPGRADE-040.md), not the fresh setup above.

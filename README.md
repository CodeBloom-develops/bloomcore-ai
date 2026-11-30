# BloomCore AI

**CodeBloom Studio · v0.4.1 · self-hosted developer preview**

A free-first, reusable AI gateway with local and cloud inference, automatic fallbacks, chat, translation, transcription, speech and scoped application API keys. This project is designed for independent self-hosting. The maintainer does **not** provide a shared hosted API, public account registration, free provider credentials, or unlimited inference. Every operator supplies their own credentials, hosts their own copy and pays any costs they choose to incur. The original BloomCore AI source code and documentation are offered under the [MIT License](LICENSE), subject to third-party rights and terms.

## Purpose and intended users

BloomCore AI helps developers add AI capabilities to their applications without implementing a separate integration for every model or provider. It provides a reusable backend API that centralises routing, scoped application credentials, processing preferences, timeouts, fallbacks and basic provider health observations. The aim is to reduce duplicated integration work, make provider changes easier and support free-first development without promising unlimited free inference.

It is intended for independent developers, students, small teams and self-hosting enthusiasts building websites, PWAs, desktop tools, mobile apps and backend services. Examples include interview coaching, translation tools, study assistants and voice utilities. The private console is for operators to configure and test the gateway; it is not a public AI chat service. Each operator supplies their own credentials and infrastructure. Local and hosted applications can use the same API contract, but local-only services cannot run inside the Cloudflare Worker and a move to Oracle requires separate deployment and verification.

The project is a developer preview. Reliability and security take priority over decorative branding. See [release status and roadmap](#release-status-and-roadmap) for tested capabilities and known limitations.

## What BloomCore is (and is not)

BloomCore is a reusable **server-side AI gateway**, not a new trained model, a public chatbot, an AI agent with autonomous tools, or a database service. It provides a single interface for applications to call supported local models and cloud providers. The developer console is a private configuration and testing utility, not an end-user product. The operator is responsible for their own hosting, provider accounts, keys, consent, usage and security.

```mermaid
flowchart TD
    A[Web / PWA / Android / iOS] --> B[Your authenticated app backend]
    B -->|Scoped bearer key| C[BloomCore API controller]
    D[Private developer console] -->|Administrator bearer key| C
    C --> E[Permissions and quotas]
    E --> F[Router and provider adapters]
    F --> G[Local services: Node only]
    F --> H[Cloud providers: explicit cloud mode]
    E --> I[Server-side key registry and counters]
```

Use local processing when data must stay on your own machine or server. Cloud mode sends content to third parties; running the gateway on Cloudflare is not the same as running the model privately on your PC. BloomBase (database infrastructure) and BloomStack (reusable app foundation) are separate planned projects, not prerequisites or bundled services.

## Contents

- [Purpose and intended users](#purpose-and-intended-users)
- [What BloomCore is (and is not)](#what-bloomcore-is-and-is-not)

1. [Choose your environment](#choose-your-environment)
2. [Install on your computer](#install-on-your-computer)
3. [Configure local AI services](#configure-local-ai-services)
4. [Configure cloud AI providers](#configure-cloud-ai-providers)
5. [Deploy to Cloudflare](#deploy-to-cloudflare)
6. [Deploy to Oracle Cloud](#deploy-to-oracle-cloud)
7. [Sign in and manage application keys](#sign-in-and-manage-application-keys)
8. [Connect an application](#connect-an-application)
9. [API reference and architecture](#api)
10. [Tests and troubleshooting](#tests-and-troubleshooting)
11. [Security, updates and migration](#security-updates-and-migration)
12. [Release status and roadmap](#release-status-and-roadmap)
13. [Contributing and licensing](#contributing-and-licensing)

## Choose your environment

| Environment | Local AI | Cloud AI | Browser console | Persistence |
|---|---|---|---|---|
| Windows PC (Node) | Yes | Optional | Password + admin key for management | Private `.env`, SQLite counters |
| Cloudflare Workers | No laptop/local models | Yes | Password + admin key for management | Durable Object |
| Oracle Linux VM (Node adapter) | Optional, if services and capacity allow | Optional | Password + admin key for management | Persistent disk, private `.env`, SQLite counters |

Local Windows speech synthesis is Windows-only. Linux can use cloud speech if enabled, and locally configured Ollama, LibreTranslate and Faster Whisper. A CPU VM may be slow for large models. Do not assume any Oracle shape or free quota is available.

## Install on your computer

### Requirements

- Node.js 22.16 or newer (use a supported LTS release); Git; a text editor such as VS Code. Download from https://nodejs.org/ and https://git-scm.com/.
- For Windows, use **Command Prompt (CMD)** in VS Code, not older PowerShell, for the commands marked `cmd`.
- For private local AI: Ollama, optional Docker for LibreTranslate, optional Python 3.11+ for Faster Whisper. Internet is needed for initial model downloads.
- Cloud providers and paid accounts are not required for local operation. Keep the repository out of shared or synced folders if it contains private configuration.

### Download and initialise

After the maintainer publishes the repository, use its GitHub **Code → HTTPS** URL, or download **Code → Download ZIP**, extract it, then open the folder containing `package.json`.

```cmd
git clone YOUR_REPOSITORY_HTTPS_URL bloomcore-ai
cd bloomcore-ai
node --version
git --version
npm run setup
npm test
```

Replace `YOUR_REPOSITORY_HTTPS_URL` with the repository URL (the CodeBloom Studio source repository is `https://github.com/CodeBloom-develops/bloomcore-ai`; access may be private). A private repo requires GitHub permission. `setup` creates a new ignored `.env` with independent random `ENGINE_API_KEY` and `DASHBOARD_PASSWORD`; it may import known provider fields from an existing CodeBloom-AI-Resources folder. It never replaces an existing `.env`. No dependency install is required for the Node runtime; Wrangler is a deployment-only dev dependency. On Linux/macOS use the same npm commands in a shell.

Open `.env` privately (`notepad .env` on Windows, `nano .env` on Linux). Save both credentials in your own password manager. If upgrading from an older version, stop Node and run `npm run console:password` first. No secrets are printed by that command. To change the password use `npm run console:password -- --rotate` with Node stopped; update the corresponding hosted secret independently. Restart to activate. Do not replace the engine key just to change the console password.

```cmd
npm start
```

Visit http://127.0.0.1:8017/ (use this address, not `localhost`). Sign in using `DASHBOARD_PASSWORD`, then enter `ENGINE_API_KEY` in the console's access key field. The two are intentionally different. Ctrl+C stops Node. In a second terminal run `npm run verify:console` and `npm run verify:keys` (no model inference). If port 8017 is occupied, stop the other BloomCore process or set PORT to an unused port in `.env` and use its matching URL.

## Configure local AI services

Install Ollama from https://ollama.com/ and start it. Pull the models your hardware can handle:

```cmd
ollama pull qwen2.5:1.5b
ollama pull qwen2.5:3b
ollama pull qwen2.5:7b
ollama list
curl http://127.0.0.1:11434/api/tags
```

7B is optional but needed for the corresponding advanced route; lower-memory systems can disable unavailable routes using `DISABLED_ROUTES` (e.g. `ollama-7b`). Review each model's licence. Never expose port 11434 publicly.

Install Docker from https://docs.docker.com/get-docker/ and use the official LibreTranslate image. The example uses English, Chinese, French and Spanish, with loopback-only networking. Initial downloads can take time.

```cmd
docker run -d --name codebloom-libretranslate --restart unless-stopped -p 127.0.0.1:5000:5000 libretranslate/libretranslate --load-only en,zh,fr,es
curl http://127.0.0.1:5000/languages
```

If the container exists, use `docker start codebloom-libretranslate`. See https://github.com/LibreTranslate/LibreTranslate for installation and supported languages. Do not repeatedly create containers. The engine uses the loopback service; Chinese aliases are normalised. The Windows convenience command `npm run services` starts existing services only; it does not install them.

Optional Faster Whisper, Windows CMD (from project directory):

```cmd
py -3.11 -m venv .venv
.venv\Scripts\python.exe -m pip install faster-whisper
.venv\Scripts\python.exe -m pip check
.venv\Scripts\python.exe -c "from faster_whisper import WhisperModel; [WhisperModel(m,device='cpu',compute_type='int8') for m in ['tiny','base','small']]"
```

Set `WHISPER_PYTHON` to the absolute path of `.venv\Scripts\python.exe` in `.env`. Linux: `python3 -m venv .venv`, then use `.venv/bin/python` for the same pip and cache commands. Install Python venv support first if required. Model caching uses internet once; actual transcription uses cached models only. If imports fail, follow https://github.com/SYSTRAN/faster-whisper and check Python/PyAV compatibility. Windows TTS uses installed System.Speech voices; it is not a portable Linux TTS engine.

Restart BloomCore and run `npm run diagnose`, followed by `npm run verify -- local`. In the console choose Private local. No automatic fallback to a cloud provider is allowed. Missing optional models/services can cause individual local verification checks to fail.

## Configure cloud AI providers

Create **your own** account/key for each provider you choose. Never use the maintainer's credentials. Only configure providers whose account settings and models you have checked for free eligibility. You can leave unused fields empty.

| Provider | Where to create credentials | Private `.env` fields |
|---|---|---|
| Gemini | https://aistudio.google.com/apikey | `GEMINI_API_KEY` |
| Groq | https://console.groq.com/keys | `GROQ_API_KEY` |
| OpenRouter | https://openrouter.ai/settings/keys | `OPENROUTER_API_KEY` |
| Workers AI | https://dash.cloudflare.com/ → AI → Workers AI → REST API | `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` |

Use a restricted Workers AI inference token, not a global Cloudflare key. It is different from Wrangler deployment authorization. OpenRouter uses `openrouter/free`; configure a zero spending cap if available and leave paid billing disabled. The `CLOUD_FREE_CONFIRMED=true` flag is your assertion, not a provider billing check or a spend guarantee. Free quotas/models may change; consult [provider documentation](docs/PROVIDERS.md). Do not add paid billing merely to run this project. Enable `CLOUD_FREE_CONFIRMED=true` only after confirming eligible accounts. Restart Node to apply local changes.

Optional routes are off by default: `ENABLE_CLOUD_TRANSLATION`, `ENABLE_CLOUD_TRANSCRIPTION`, `ENABLE_CLOUD_TTS`. Enable individually only after confirming free eligibility. `ENABLE_CLOUD_AUDIO` is the legacy fallback when individual flags are absent. The cloud backend sends inputs to external providers, so obtain user consent and avoid sensitive data. See `.env.example` for settings and timeouts.

## Deploy to Cloudflare

This uses your own Workers account and a SQLite Durable Object. No additional database account is required. Workers AI inference and Workers hosting are separate services. Confirm both limits and billing settings before deploying; use the Free plan where available.

### First deployment (Windows CMD)

From your own project folder, make sure `.env` contains a strong independent password and admin key and your selected provider settings. Install the locked deployment dependency:

```cmd
npm ci
set "CLOUDFLARE_API_TOKEN=" & set "CF_API_TOKEN=" & set "CLOUDFLARE_API_KEY=" & set "CF_API_KEY=" & set "CLOUDFLARE_ACCOUNT_ID=" & set "CF_ACCOUNT_ID="
echo # Deployment only>"%TEMP%\bloomcore-wrangler.env"
npx wrangler login --env-file "%TEMP%\bloomcore-wrangler.env"
npx wrangler whoami --env-file "%TEMP%\bloomcore-wrangler.env"
npx wrangler deploy --dry-run --env-file "%TEMP%\bloomcore-wrangler.env"
```

Authenticate in the browser using your own Cloudflare account. If Wrangler prints a URL instead, open it in a browser on the same computer. Confirm the correct account. The empty temporary deployment env prevents the inference token in `.env` from being confused with a deployment credential. If you already have a Worker with this name, choose a different name in `wrangler.jsonc` for a fresh installation; never change the name of an existing production Worker just to update it. Keep QUOTA, its class and migration unchanged on upgrades.

If the dry-run succeeds and cloud accounts are confirmed, run:

```cmd
npm run prepare:cloud
npx wrangler deploy --env-file "%TEMP%\bloomcore-wrangler.env" --secrets-file .cloud-secrets.json
if exist .cloud-secrets.json del .cloud-secrets.json
```

`prepare:cloud` writes an ignored, sensitive temporary file. Delete it even if deployment fails. Save the HTTPS Worker URL printed by Wrangler. On Linux/macOS use `unset CLOUDFLARE_API_TOKEN CF_API_TOKEN CLOUDFLARE_API_KEY CF_API_KEY CLOUDFLARE_ACCOUNT_ID CF_ACCOUNT_ID`, `DEPLOY_ENV=$(mktemp)`, pass `--env-file "$DEPLOY_ENV"`, and delete temporary files with `rm -f`. The Worker only exposes cloud routes; it cannot reach your laptop's Ollama or LibreTranslate.

### Verify and maintain

Open the actual Worker URL in a private browser window: the password form should appear. Sign in, enter the administrator engine key, and test a short non-sensitive prompt. In CMD:

```cmd
set "BLOOM_VERIFY_URL=https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev"
npm run verify:console
npm run verify:keys
npm run verify -- cloud --confirm-free
set "BLOOM_VERIFY_URL="
```

Use the exact origin, no extra path. Verification reads the private `.env`; the local file must hold the correct hosted credentials. Use a separate private verification copy if hosted credentials differ. The cloud inference test consumes quota. Optional routes use `npm run verify -- optional --confirm-free` only after opt-in. `verify:console` deliberately does not call an inference provider. On an existing deployment do not resend all secrets: use `npx wrangler secret put DASHBOARD_PASSWORD --env-file "%TEMP%\bloomcore-wrangler.env"` and paste the new password when prompted; deploy the code separately. For v0.4.1 existing installations see [upgrade guide](docs/UPGRADE-041.md). Delete the deployment-only temporary env when done. Official docs: https://developers.cloudflare.com/workers/configuration/secrets/ and https://developers.cloudflare.com/durable-objects/.

## Deploy to Oracle Cloud

See the detailed [Oracle VM installation guide](docs/ORACLE.md), including SSH, Node, systemd, HTTPS reverse proxy, firewall, verification and safe registry transfer. Oracle is optional; neither a paid account nor a second hosting provider is required to use BloomCore. Use a VM eligible for your account's free resources only if available, and review costs. The Node service binds `127.0.0.1`; do not open port 8017 to the internet. For a public HTTPS endpoint you need an appropriate domain/TLS configuration; a private SSH tunnel can test the service without one. Oracle deployment has not yet been tested by the maintainer.

## Sign in and manage application keys

### Understand the three credential types

| Credential | Purpose | Where it belongs |
|---|---|---|
| `DASHBOARD_PASSWORD` | Opens the private developer console | Operator password manager and gateway secret configuration |
| `ENGINE_API_KEY` | Administrator API access, key management and provider health/probes | Gateway secret configuration and trusted administrator only |
| Scoped application API key | Allows one application to use its assigned tasks and processing modes | That application's backend secret configuration |
| Upstream provider keys | Authorize Gemini, Groq, OpenRouter or Workers AI | BloomCore gateway secrets only |

![Illustrated explanation of why an application API key cannot manage other keys](docs/images/administrator-key-required.png)

*Illustrative mockup, not an exact screenshot or official logo. Viewing managed keys means viewing IDs and permissions, never recovering the original secret. The illustrated eye icon is not a promise of an additional control on the engine access field.*

If **Administrator key required** appears while using a scoped key, that is expected: the server rejects management with HTTP 403. Chat may still work. Replace the value in the **Engine access key** field with the administrator `ENGINE_API_KEY` to manage keys. A login session alone is not sufficient. On Windows, `npm run verify -- copy-key` copies the configured administrator key without intentionally printing it; paste immediately into the trusted console. Do not take a screenshot of the clipboard or `.env`, and clear clipboard history after use if enabled. Use only the matching installation's key. Do not rotate it merely because an app key lacks administrator rights.

### Create, copy and revoke keys

1. Open your own local or hosted console. Enter `DASHBOARD_PASSWORD` on the login screen. There is no public registration or password recovery service.
2. Paste `ENGINE_API_KEY` into the access key field (not a provider key). The console password does not authorize API requests. The engine key remains in page memory, not persistent browser storage.
3. Enter an application ID of 1–40 lowercase letters, digits, hyphens or underscores; no spaces, and `admin` is reserved. Example: `intervia`, `novel-translator`.
4. Select only the tasks and modes the app needs. Hosted keys are cloud-only. Click **Get API key for an app**, then Show or Copy. The raw secret is displayed once. Store it in the backend secret store, never a public browser bundle or mobile binary.
5. Use **Manage existing keys** to inspect IDs and permissions, rotate or revoke. Rotation invalidates the previous key, so update the consuming backend. Sign out when done.

The login is server-side, no-store, signed 30-minute HttpOnly/SameSite=Strict cookie, Secure on HTTPS, origin-checked form posts and persistent login attempt limits (10/minute and 100/day per installation). A copied session cookie can be replayed until expiry; logout removes the browser cookie, not a stolen copy. Password or engine-key rotation invalidates signed sessions. The shared login rate limit can temporarily block legitimate users during abuse; consider an additional identity-aware proxy/WAF for stronger production protection. Missing/weak password fails closed for the console but doesn't disable bearer API requests. No browser-local registry is used. See [key manager](docs/KEY-MANAGER.md).

## Connect an application

Store the following **in your application's backend secret configuration**, replacing placeholders:

```dotenv
BLOOMCORE_BASE_URL=https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev
BLOOMCORE_API_KEY=YOUR_SCOPED_APPLICATION_KEY
BLOOMCORE_MODE=cloud
```

For a local app use `http://127.0.0.1:8017` and `local` mode. Local-only keys cannot access the hosted Worker. Node backend example:

```js
const response = await fetch(process.env.BLOOMCORE_BASE_URL + '/v1/chat/completions', {
  method: 'POST',
  headers: { Authorization: 'Bearer ' + process.env.BLOOMCORE_API_KEY, 'Content-Type': 'application/json' },
  body: JSON.stringify({ model: 'bloomcore', mode: process.env.BLOOMCORE_MODE || 'cloud', profile: 'balanced', messages: [{ role: 'user', content: 'Hello' }], max_tokens: 128 })
});
if (!response.ok) throw new Error('BloomCore HTTP ' + response.status);
const result = await response.json();
console.log(result.choices[0].message.content);
```

Python/Java/PHP backends can use the same HTTPS endpoint and bearer header. Web, PWA, Android and iOS clients call **their own authenticated backend**; that backend calls BloomCore. Never embed the BloomCore key in frontend code or ship it in mobile apps. Authenticate end users and limit requests per user, validate input, and require consent before cloud requests. Do not expose a free unauthenticated proxy to your private gateway. See `examples/server.mjs`.

### Example permissions for your applications

| Application ID | Suggested permissions | Mode |
|---|---|---|
| `intervia` | Chat; transcription/speech only if those services are enabled and tested | Cloud for hosted apps, local for private PC |
| `novel-translator` | Translation; chat if needed for contextual text work | Local or explicitly consented cloud |
| `devplan` | Chat | Cloud for hosted apps |
| `jobprep` | Chat | Cloud for hosted apps |

Each installation issues and stores its own keys. Do not assume a key issued on the PC works on the Worker: it must exist in that server's registry with the correct permissions. Rotate a key if lost, update its consuming backend, then test. Never use the administrator key as the application credential.

### Additional backend examples

Use placeholders in documentation and environment variables or secret managers for real values. Examples assume a supported Node runtime and a trusted gateway URL. In a backend script launched with a private environment file, use `node --env-file=.env your-script.mjs`. Cloud examples require consent and a confirmed free-eligible provider account.

Python (standard library, chat):

```python
import json, os, urllib.request
base = os.environ['BLOOMCORE_BASE_URL'].rstrip('/')
body = {'model': 'bloomcore', 'mode': os.environ['BLOOMCORE_MODE'],
        'profile': 'balanced', 'max_tokens': 128,
        'messages': [{'role': 'user', 'content': 'Explain a REST API briefly.'}]}
req = urllib.request.Request(base + '/v1/chat/completions',
    data=json.dumps(body).encode(), method='POST',
    headers={'Authorization': 'Bearer ' + os.environ['BLOOMCORE_API_KEY'],
             'Content-Type': 'application/json'})
with urllib.request.urlopen(req, timeout=180) as response:
    print(json.load(response)['choices'][0]['message']['content'])
```

Node backend (translation and audio):

```js
import { readFile, writeFile } from 'node:fs/promises';
const base = process.env.BLOOMCORE_BASE_URL.replace(/\/$/, '');
const mode = process.env.BLOOMCORE_MODE;
const auth = { Authorization: `Bearer ${process.env.BLOOMCORE_API_KEY}` };
async function jsonTask(path, body) {
  const r = await fetch(base + path, { method: 'POST',
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode, ...body }) });
  if (!r.ok) throw new Error(`BloomCore HTTP ${r.status}`);
  return r;
}
const translation = await jsonTask('/v1/translate', {
  text: 'Hello, how are you?', source: 'en', target: 'fr', profile: 'balanced'
});
console.log((await translation.json()).translation);
// Optional, only with appropriate audio permission and enabled provider:
// const transcript = await fetch(base + '/v1/audio/transcriptions?mode=' + mode, {
//   method: 'POST', headers: { ...auth, 'Content-Type': 'audio/wav' },
//   body: await readFile('sample.wav') });
// if (!transcript.ok) throw new Error(`BloomCore HTTP ${transcript.status}`);
// console.log((await transcript.json()).text);
// const speech = await jsonTask('/v1/audio/speech', { text: 'Hello.' });
// await writeFile('speech.wav', Buffer.from(await speech.arrayBuffer()));
```

Java, PHP and other backend languages use the same HTTP method, JSON body and bearer authorization header. Keep the frontend separate. Do not expose a backend endpoint that accepts arbitrary requests without end-user authentication and limits. An app with voice features must separately implement recording consent, retention, and pronunciation assessment if required; text transcription alone cannot reliably assess pronunciation.

## API

All `/v1/*` endpoints require bearer authentication; administrative key management and provider diagnostics additionally require the administrator engine key. `/health` is public and exposes only status, version and runtime. No CORS is enabled. Call from your app backend, not public browser JavaScript or mobile app binaries. `/health` reports process status only; `/v1/models` lists configured routes, not health or model quality. The dashboard is password protected; its cookie never authorizes API calls. The master key is for administration. Scoped application keys are supported; no public multi-tenant deployment until end-user auth and production abuse controls are validated.

| Method | Path | Input |
| --- | --- | --- |
| GET | /health | none |
| GET | /v1/models | none |
| POST | /v1/chat/completions | JSON: messages, mode, max_tokens; model optional, bloomcore only; profile, route, stream |
| POST | /v1/translate | JSON: text, source, target, mode |
| POST | /v1/audio/transcriptions?mode=local | Raw WAV, MP3 or WebM (5 MiB maximum) |
| POST | /v1/audio/speech | JSON: text, mode=local or cloud; returns WAV |
| GET | /v1/providers/health | Administrator only; observed metrics |
| POST | /v1/providers/probe | Administrator only; JSON mode, route |
| GET / POST | /v1/admin/keys | Administrator only; list or create |
| POST | /v1/admin/keys/{id}/rotate | Administrator only; returns replacement secret |
| DELETE | /v1/admin/keys/{id} | Administrator only; revoke |
| GET | /v1/admin/keys/backup | Administrator only; sensitive hash registry export |

Limits in this version: chat supports 1–16 messages totalling at most 8,000 characters, JSON bodies are limited to 32 KiB for inference, `max_tokens` accepts 16–512 (some adapters cap output at 256), speech text is limited to 500 characters locally or 200 in cloud mode. Split longer content deliberately and validate continuity; the gateway is not a full document/EPUB translator. Truncated output is an error rather than a complete result.

Chat uses an OpenAI-like response shape, not full OpenAI protocol compatibility. Native chat streaming is implemented for Ollama, Gemini, Groq, OpenRouter and Cloudflare-compatible chat endpoints; live Cloudflare streaming needs fresh verification after upgrading. It uses BloomCore-specific SSE events, not OpenAI streaming compatibility. Tools, multipart OpenAI audio, embeddings, image and live voice APIs are not supported. Translation limit 1200 characters per request; no guaranteed literary continuity or document processing. Speech synthesis uses the installed Windows voice locally or Groq English in cloud mode. Transcription does not assess pronunciation. See [integration examples](examples/server.mjs).

## Architecture (MVC + service layer)

- `src/models/`: shared contracts, types and errors.
- `src/controllers/`: input validation, authentication and HTTP route handling.
- `src/views/`: dashboard.
- `src/services/`: adapters, routing and quotas.
- `src/adapters/`: Node HTTP and Cloudflare Worker entry points.
- `scripts/`: private configuration import and local transcription.

The Node adapter uses built-in HTTP rather than Fastify in this preview because dependencies could not be fetched during development. The core uses standard Fetch APIs so Fastify can be introduced later without replacing provider logic. Node runs TypeScript via native type stripping. Full TypeScript static checking is not configured yet. Local provider URLs are fixed loopback addresses. The Worker uses its existing SQLite Durable Object for shared request counters and persistent application key hashes; local counters persist in SQLite. Fallback on timeout, rate limit, service unavailable and model not found only, plus a task-specific unsupported-language condition. Safety refusals and invalid requests stop. Up to six attempts; no silent paid model fallback. Translation routes use dedicated translation first when enabled. Local Qwen 3B is included for development; review its model licence before commercial use. See docs/PROVIDERS.md.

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



## Tests and troubleshooting

### Quotas and costs

The checked source enforces 4 requests/minute and 50/day per scoped application ID, 10/minute and 200/day per gateway for authenticated non-key-management API calls. Key management has its own 20/minute and 200/day budget. Provider attempts have separate fixed counters (Gemini 3/minute, 15/day; Groq chat 3/minute, 50/day shared across its models; OpenRouter 2/minute, 15/day; Cloudflare 3/minute, 30/day shared across its routes). These are application safeguards, not provider entitlements, token/price budgets or billing guarantees. Failed attempts may consume quota; counters reset by UTC minute/day windows. Avoid repeatedly running verification or probes; they can exhaust the small limits. Provider 401/403 errors are not retried as transient failures, while 429 and selected server errors may trigger fallback before output. Fix credentials or permissions rather than trying to bypass a restriction. For temporary unavailability use bounded backoff, respect the upstream quota and do not switch to paid routes automatically.


| Command | Purpose |
|---|---|
| `npm test` | Offline unit/regression tests (mocked providers and registry) |
| `npm run verify:console` | Live console login/logout and API separation, no inference |
| `npm run verify:keys` | Live scoped-key create/rotate/revoke, no inference |
| `npm run diagnose` | Local service readiness |
| `npm run verify -- local` | Local chat, translation, audio tests |
| `npm run verify -- cloud --confirm-free` | Hosted/cloud chat and translation, consumes quota |

- 401 API: check correct engine/scoped key and target environment. 401 login: check dashboard password, not engine key. 403: permissions or login origin mismatch. 429: quota or login limit; do not retry continuously. 503 console: missing/invalid password or HTTPS origin configuration. 503 inference: check configured providers, cloud opt-in and cooldown. Port conflict: stop the previous Node process. Wrong version: check `/health` and refresh the browser. Worker health reports configured routes, not guaranteed provider success.
- Dashboard login works at `127.0.0.1` in local mode. On Oracle behind HTTPS set `DASHBOARD_ORIGIN` to the exact external HTTPS origin (no trailing slash). Never use the external HTTP origin. If `Forbidden origin` occurs even with a correct password, check that the server is the latest running process and the browser sends the exact expected Origin. A prior source revision used `Referrer-Policy: no-referrer`; the maintainer applied a same-origin policy repair locally. Do not remove the Origin check. Review `src/services/console-auth.ts` and rerun browser login and `verify:console` before deploying changes.
- Check the provider dashboard for quota/billing, do not share errors that include tokens. The 0.4.1 automated tests do not certify production security or provider accuracy.

## Security, updates and migration

- Keep `.env`, `.runtime`, `.cloud-secrets.json`, backup files, model caches, private SSH keys and logs out of Git. Use a password manager. Never publish the maintainer's endpoint in documentation or distribute credentials.
- Local Node registry is hash-only in `.env`; Cloudflare persists hashes in its existing Durable Object. Export using `npm run registry -- export` with `BLOOM_VERIFY_URL` set to the trusted origin. Import into a stopped clean Node target with `npm run registry -- import-local --server-stopped`. Review [migration instructions](docs/KEY-MANAGER.md); never publish registry backups. Provider secrets and administrator credentials require separate secure provisioning. Quota history is not portable; coordinate cutover.
- Before committing: `git status --short --ignored`, explicitly stage intended source, `npm run audit:release`, review `git diff --cached` locally. The scan is limited; review full history and commit author metadata before changing repo visibility. Rotate any exposed credentials. Preserve the MIT copyright and licence notice; review dependency/model terms before redistribution. Public source does not mean public production access. Keep pull requests reviewed and deployment manual.
- Existing v0.4.0 users: follow [upgrade guide](docs/UPGRADE-041.md). Do not recreate Worker/storage or reseed the hosted registry. Keep your current URL and app keys. Changes to hosting/DNS require independent verification. No guarantee of zero costs, uptime, production security or model correctness.


## Release status and roadmap

**v0.4.1 — developer preview, not a production certification.** The source archive's 57 automated tests passed on Node 22.16.0 during documentation preparation. The maintainer's screenshots show 14/14 local verification checks on v0.4.0, 8/8 console checks and 12/12 key checks on v0.4.1, and successful hosted Groq chat with a scoped key. A v0.4.1 hosted inference test reported 12/15 passes: Cloudflare Qwen streaming, automatic Fast and English-to-French cloud translation failed in that run. A successful manual Groq request does not resolve those failures. Local speech and transcription have basic smoke-test coverage; accuracy, long input handling and performance need further application-level tests. Oracle has not been deployed or independently verified. Optional cloud audio and dedicated cloud translation remain off until separately tested. Provider availability and costs may change; no promise of unlimited free requests.

| Priority | Future work | Status |
|---|---|---|
| Before relying on cloud defaults | Diagnose remaining 403/429 and streaming failures; test fallback with current provider credentials; validate cloud translation quality | Open |
| Before public source publication | Review history and secrets, rotate exposed credentials, confirm rights to license original contributions, review model/provider terms and private identity metadata | Open |
| Before production use | Independent security review, abuse/load tests, private backup and restore drill, app-specific end-user auth and privacy checks | Open |
| When needed | Oracle VM deployment, registry transfer and rollback rehearsal | Planned |
| When useful | Structured redacted logs, durable metrics, configurable limits, global request deadlines, stronger provider diagnostics | Planned, not implemented |
| When needed | Longer translation workflows, quality evaluation, additional providers, SDKs, typed contracts and optional Fastify adapter | Planned |

No official logo, elaborate UI or full logging stack is necessary for this milestone. Current provider health metrics are lightweight, in-memory observations rather than a persistent audit logger. If logging is added, never record bearer credentials, raw prompts/audio or full provider responses by default. Functional improvements take priority over cosmetic work.

## Contributing and licensing

The source repository may become publicly readable once approved, but no shared hosted service or public registration will be offered. Use your own installation. See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md). For changes, work on a branch or fork once available, run `npm test`, explain the change and tests in a pull request, and use synthetic test data. Never include private provider credentials or live endpoint details. Do not run unreviewed contributor code with production secrets. Security issues should be reported privately, not in a public issue.

### License

BloomCore AI's original source code and documentation are licensed under the [MIT License](LICENSE), copyright (c) 2026 CodeBloom Studio. You may use, modify, distribute and commercialise the covered materials, subject to the licence's copyright and permission notice requirement. Contributions are welcome but not mandatory. The software is supplied without warranty; the maintainer does not provide a shared hosted API or guaranteed support.

The MIT licence does not grant access to any private hosted BloomCore AI installation, credentials, accounts, quotas or data. It does not license third-party dependencies, model weights or hosted services under MIT; their original terms continue to apply. No permission to imply endorsement by CodeBloom Studio or to use its branding as your own is granted by this notice. Operators remain responsible for complying with applicable provider terms, privacy obligations and third-party licences.

Keep `private: true` in `package.json` to prevent accidental npm publication; this setting is independent of the source licence and GitHub repository visibility.

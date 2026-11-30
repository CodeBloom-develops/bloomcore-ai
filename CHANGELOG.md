# 0.4.0 — hosted key management preview

- Hosted administrator key creation/list/rotation/revocation using existing Durable Object. One-time legacy seed; hash-only migration export and local import.
- Restore missing shared model types and correct root model cache ignore pattern.
- Independent cloud audio opt-ins, 200-character cloud speech cap, WAV validation.
- Preserve existing routes, API contracts, provider secrets, quotas and Worker identity. New tests and non-inference live key verifier.
- Pending: live Worker regression and persistence, optional audio eligibility and live audio quality, comprehensive security/licence review before public release.

# 0.3.1

- Local administrator-only application key manager with one-time secret delivery, permissions, listing and immediate revocation.
- Three new automated tests.
- No change to Whisper or cloud deployment.

## 0.2.0 — Performance preview

- Independent processing location and performance profiles; manual registered-route selection.
- Configurable provider timeouts, observed latency and health, targeted chat probe and cooldown recovery.
- Native chat streaming for Ollama, Gemini, Groq and OpenRouter; no fallback after output.
- Cloudflare Llama model ID aligned with maintainer’s successful test.
- Existing credentials, opt-in settings, quotas and MVC structure preserved.
- 29 automated tests pass; live integration and deployment remain pending.

# Changelog

## 0.1.0 — 2026-11-29

Initial MVC preview: standard Fetch core, Node/Worker adapters, private dashboard, chat, translation, local transcription, opt-in Groq audio, bounded fallback and quotas. No public release, license or live cloud deployment yet.

## 0.3.0 — consolidated release candidate
- Integrated v0.2 repair, private clipboard validation, Whisper timeout and model selection; safe local subprocess diagnostics.
- Existing service startup and direct diagnostics; local Windows TTS; Cloudflare compatible streaming adapter.
- Scoped app keys, persistent SQLite request counters, route disable switch, verification report and staged source audit.
- Retained existing API paths, profiles and privacy boundary. Live verification, deployment, cost and licence review pending.

## 0.4.1
- Server-side password-protected console, signed 30-minute session cookie, sign-out, origin validation, shared login attempt cap and fail-closed password configuration.
- Existing bearer API, registry schema, provider routes and Worker Durable Object unchanged.
- Password generation/rotation and live console verification scripts; 10 new regression tests.
- Detailed self-hosting README and Oracle deployment guide; no shared public API or bundled credentials.

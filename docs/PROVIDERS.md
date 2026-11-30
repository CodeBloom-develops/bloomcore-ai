# Provider registry (preview)

Verified previously by maintainer's individual CMD tests (not through this engine): Gemini 3.5 Flash-Lite, Groq Qwen 3.8 27B, GPT-OSS 20B/120B, Cloudflare Llama alias and Qwen, OpenRouter free router, Ollama Qwen 1.5B and LibreTranslate. The engine uses these exact IDs; availability may change. Check before release.

Cloud chat Fast preference: Gemini -> Groq Qwen -> Cloudflare Llama -> Groq 20B -> OpenRouter free -> Cloudflare Qwen -> Groq 120B. Balanced: Groq Qwen -> Gemini -> Groq 20B -> Cloudflare Qwen -> Cloudflare Llama -> OpenRouter free -> Groq 120B. Advanced: Groq 120B -> Cloudflare Qwen -> Groq 20B -> Gemini -> Groq Qwen -> OpenRouter free -> Cloudflare Llama. Maximum six actual attempts; quota-limited entries skipped. These are preferences from the v0.4.1 archive, not guaranteed availability. Translation first uses optional Cloudflare M2M100, then same text models. Local translation: LibreTranslate -> profile-selected Qwen routes, on transient failures only. A LibreTranslate unsupported language can return HTTP 400, which stops the request; use supported local language pairs. Local chat uses fast, balanced or advanced profiles (see README). Local speech recognition fast: tiny -> base -> small; balanced: base -> small -> tiny; advanced: small -> base -> tiny with isolated Python child, offline model loading. Groq speech recognition large-v3 -> turbo; synthesis Orpheus English in cloud mode; Windows installed voices in local mode (no cross-mode fallback). Additional M2M100 and Groq audio routes opt-in and not integration-tested.

No extra downloads needed. OPUS-MT, Kokoro, Piper, Cloudflare Whisper, Mistral, Cerebras, Hugging Face, and new providers are future candidates, not claimed to be free or implemented. A free trial is not a renewable free tier. Model licensing and commercial usage terms need review, particularly translation model weights and third-party providers. LibreTranslate runs separately over HTTP; no AGPL code copied. Qwen 2.5 3B is enabled for development; confirm the model-specific licence before commercial use. No model binaries distributed.

## Official reference links
- https://ai.google.dev/gemini-api/docs/pricing
- https://console.groq.com/docs/rate-limits
- https://openrouter.ai/docs/faq
- https://developers.cloudflare.com/workers-ai/platform/pricing/
- https://developers.cloudflare.com/workers-ai/models/m2m100-1.2b/
- https://developers.cloudflare.com/workers/configuration/secrets/
- https://developers.cloudflare.com/durable-objects/platform/pricing/
- https://console.groq.com/docs/text-to-speech/orpheus
- https://ollama.com/library/qwen2.5
- https://github.com/LibreTranslate/LibreTranslate
- https://github.com/SYSTRAN/faster-whisper

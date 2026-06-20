# Migrate from Gemini to DeepSeek

## Why
Gemini free tier rate limits are too restrictive (~2 RPM, 60 req/day). DeepSeek is ~$0.0002/req (pay-as-you-go, no monthly fee).

## Changes
1. `.env` — rename `DEEPSICK_KEY` → `DEEPSEEK_API_KEY`
2. `src/lib/deepseek.ts` — new file using fetch to call DeepSeek OpenAI-compatible API
3. `src/app/api/generate-video/route.ts` — update import
4. `package.json` — remove `@google/generative-ai`

## DeepSeek API details
- Endpoint: `POST https://api.deepseek.com/v1/chat/completions`
- Model: `deepseek-chat`
- Auth: `Authorization: Bearer <key>`
- JSON mode: `response_format: { type: "json_object" }`
- No new npm packages needed (uses built-in `fetch`)

## Verification
- `npm run build` — 0 errors
- `npm run dev` — send a product message, confirm no 429 errors
- Remove `@google/generative-ai` dep after build passes

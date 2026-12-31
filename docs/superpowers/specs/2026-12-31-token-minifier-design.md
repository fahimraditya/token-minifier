# Token Minifier — design

## Intent

Everyday chatbot users who write in Indonesian pay a token tax: their prompts use more tokens than the same request in English. Token Minifier is a static, open-source web playground that turns a prompt into terse English and shows the token savings immediately.

Success looks like: paste an Indonesian prompt, press **Compress prompt**, see a shorter English prompt and a believable `−N% tokens saved` figure within a second or two.

## Goals

- One-page, responsive playground with editable input and output.
- Instant mode: deterministic, client-side compression for English prompts plus a curated Indonesian → English map covering common chat requests and the three presets.
- AI mode: BYOK call from the browser to any OpenAI-compatible chat-completions endpoint using the spec's system prompt verbatim.
- Accurate `o200k_base` and `cl100k_base` token counts with `js-tiktoken`, both client-side.
- Clear feedback for partial translation, stale output, failures, and increased token counts.
- Core engine in `src/core/` with no React or DOM dependencies, covered by tests.

## Non-goals

- Full offline translation for arbitrary languages. Instant mode only translates phrases it knows and says so when it cannot.
- A backend, accounts, analytics, or telemetry.
- Storing prompts or outputs.
- Streaming responses, automatic retries, or guessing token overhead for chat wrappers.

## Constraints

- Vite + React + TypeScript + Tailwind CSS + Lucide.
- `js-tiktoken/lite` rank imports must work in the browser bundle.
- API keys stay in `localStorage`, are never logged, and are only sent to the provider endpoint the user chose.
- Never remove negations while compressing.
- Never rewrite code spans, URLs, paths, quoted literals, or placeholders.

## Approaches considered

1. **Next.js** — better for server routes, but there is no server work. More surface area and a risk of keys or prompts reaching a server. Rejected.
2. **Vite + React static SPA** — chosen. Static hosting, no backend, smallest operational surface.
3. **Bundled offline translation model** — would make Instant mode translate arbitrary text, but adds megabytes and first-run latency. Rejected for v1.

## Decisions

- Instant mode marks a result **Partial translation** when Indonesian stopwords remain, and **Not translated** for unsupported source languages.
- English compression rules only apply when they strictly reduce tokens for the tokenizer currently selected. Translation rules always apply.
- Protected spans and negations survive both compression levels. Aggressive adds article and intensifier removal.
- Language detection is a lightweight stopword/script heuristic and is labelled "likely".
- LLM mode shows only the spec's system prompt plus the user prompt. Compression level is disabled in AI mode.
- "Open in ChatGPT" and "Open in Claude" copy the prompt and open a new chat, because long prefill URLs can truncate.
- Changing anything that affects the compressed result marks the existing output **Out of date**.
- `localStorage` is an accepted risk for this BYOK tool; the UI says keys are stored in this browser only.

## Parts

- `src/core/tokenizer.ts` — lazy tokenizer loading, counting, savings math.
- `src/core/language.ts` — script and stopword language detection.
- `src/core/dictionary.ts` — translation, filler, phrase, and synonym rules.
- `src/core/ruleCompressor.ts` — span protection, rule application, cleanup, restoration.
- `src/core/llmCompressor.ts` — exact system prompt, request, response and error mapping.
- `src/core/presets.ts` — three Indonesian presets.
- `src/lib/settings.ts` — AI provider presets and localStorage round-trip.
- `src/lib/clipboard.ts` — clipboard write with a legacy fallback.
- `src/components/Playground.tsx`, `TokenStats.tsx`, `TokenBreakdown.tsx`, `ApiKeyModal.tsx` — UI.
- `src/core/__tests__/` — Vitest coverage for the engine.

## Open items for the builder

None. Provider CORS behavior and bundle size are verified during the final task and reported honestly if they fall short.

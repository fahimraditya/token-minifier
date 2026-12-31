# Token Minifier

A static web playground that turns prompts into terse English and shows how many tokens you save, with no backend and no account.

**Live demo:** https://fahimraditya.github.io/token-minifier/

Paste a prompt, press **Compress prompt**, and get an editable English prompt plus a live token comparison from `js-tiktoken` (`o200k_base` and `cl100k_base`). It works offline in **Instant** mode, or with your own API key in **AI** mode.

## The token tax

BPE tokenizers are tuned for English. The same request in Indonesian often splits into more tokens than its English equivalent, and every extra token is money and context spent. For example, the built-in “Casual request” example is **40 tokens** in Indonesian and **26 tokens** after Instant compression with `o200k_base` (35% saved). Prompts that mention code, URLs, and constraints are usually longer and cost more.

Token Minifier compresses the request before you send it:

- **Instant (offline, free)** removes pleasantries, filler, and verbose phrases, and swaps multi-token words for shorter ones. A curated Indonesian → English phrase map covers the three examples and common chat requests.
- **AI (BYOK)** asks your own OpenAI-compatible chat-completions provider to translate and compress the prompt into telegraphic English using the tool's system prompt.

## How it behaves

- Instant mode compresses English, and translates Indonesian as far as its phrase map allows. If Indonesian words remain, the result is marked **Partial translation**; unsupported languages are left untouched and marked **Not translated**. These flags are honest limits, not a full translator.
- Compression only applies an English rewrite when it strictly reduces the token count for the tokenizer you selected. Translation rules always run, even if the English is longer.
- Negations (`not`, `don't`, `never`, `without`, `jangan` → `do not`) are preserved.
- Code spans, fenced code blocks, URLs, file paths, quoted literals, HTML tags, and `{{placeholders}}` / `${placeholders}` are masked before rewriting and restored byte-for-byte.
- **Balanced** keeps articles; **Aggressive** also removes articles and intensifiers.
- Changing the input, mode, level, or tokenizer after compressing marks the output **Out of date**. Editing the output itself is allowed and recalculates the compressed token count live.
- **AI mode** uses the exact system prompt below, disables the compression-level control, and never overwrites a previous output when a request fails. It shows an actionable message for auth, rate-limit, not-found, server, network/CORS, timeout, and malformed responses.

<details>
<summary>AI system prompt (sent verbatim)</summary>

```text
You are a Semantic Prompt Compressor. Translate the user's input into English and compress it into the shortest possible telegraphic form while preserving 100% of the core intent, constraints, and technical terms. Rules: 1) Remove all pleasantries, filler words, and unnecessary articles (a, an, the). 2) Prefer common, short single-token English verbs/nouns (e.g., 'use' instead of 'utilize', 'fix' instead of 'rectify'). 3) Never drop negative constraints (not, don't, never, without). 4) Output ONLY the compressed English prompt, no explanations.
```

</details>

## BYOK, storage, and CORS

- AI mode calls an OpenAI-compatible `POST {endpoint}/chat/completions` directly from your browser. Presets exist for OpenRouter, OpenAI, Groq, DeepSeek, and a custom endpoint; endpoint and model are editable because providers retire model names.
- The API key, endpoint, model, and provider are kept in `localStorage` under `token-minifier.ai-settings.v1`. They are sent only to the endpoint you configured. Nothing is sent anywhere by the app itself; there is no backend, telemetry, or analytics.
- Prompts and outputs are not stored; they live in memory for the current tab only.
- Because requests come from the browser, a provider must allow cross-origin requests (CORS). If AI mode reports a connection/CORS failure, try OpenRouter or a proxy you control. CORS behavior of each live provider was not verified during this build.
- Token counts cover the prompt text only, not chat-template overhead. `cl100k_base` is an approximation for Claude and Llama models.

## Run it

Requires Node.js 20 or newer.

```bash
npm install
npm run dev       # start the Vite dev server
npm test          # run the Vitest suite (73 tests)
npm run build     # type-check and build to dist/
npm run preview   # serve the production build locally
```

The output in `dist/` is fully static and can be hosted anywhere.

## Directory map

```text
src/
├── core/                    # framework-free engine, no React or DOM imports
│   ├── tokenizer.ts         # lazy js-tiktoken loading, counting, savings math
│   ├── language.ts          # script + stopword language heuristic
│   ├── dictionary.ts        # Indonesian → English rules, filler/synonym rules
│   ├── ruleCompressor.ts    # span protection, rule application, cleanup, restore
│   ├── llmCompressor.ts     # exact system prompt, BYOK client, error mapping
│   ├── presets.ts           # three Indonesian example prompts
│   └── __tests__/           # Vitest coverage for the engine
├── lib/
│   ├── settings.ts          # provider presets + localStorage round-trip
│   ├── clipboard.ts         # copy with legacy fallback
│   └── __tests__/
├── components/
│   ├── Playground.tsx       # state, controls, editors, results
│   ├── TokenStats.tsx       # savings badge, counts, token-length bars
│   ├── TokenBreakdown.tsx   # optional per-token chips
│   ├── ApiKeyModal.tsx      # native <dialog> for AI settings
│   └── __tests__/
├── test/setup.ts            # Testing Library cleanup + dialog shim for jsdom
├── App.tsx
├── index.css                # Tailwind v4 theme (fog / ink / ultramarine / green)
└── main.tsx
```

## Verification notes

- `npm test`: 6 files, 73 tests passing.
- `npm run build`: TypeScript and Vite build succeed.
- Browser smoke test (Chromium, production build):
  - Instant mode with the “Casual request” preset: 40 → 26 tokens, `−35% tokens saved`, language badge, editable output, and token breakdown all worked.
  - AI mode against a local OpenAI-compatible mock endpoint: the request hit `/v1/chat/completions` with `Bearer` auth, the configured model, the exact system prompt, and the user prompt; the mocked reply appeared as the output with `−75% tokens saved`.
  - 390 px mobile viewport: no horizontal overflow.
- Bundle size (gzip): app JS ≈ 85 KB, CSS ≈ 8 KB. Tokenizer ranks are loaded on demand: `o200k_base` ≈ 2.3 MB (≈ 1.15 MB gzip) and `cl100k_base` ≈ 1.1 MB (≈ 510 KB gzip), so first paint is not blocked by them.
- Not verified: live calls against real provider APIs (no key was used), and cross-browser CORS behavior beyond Chromium.

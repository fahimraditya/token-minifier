# Token Minifier Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a static React playground that compresses prompts into terse English with instant rules or a BYOK LLM, showing live token savings.

**Architecture:** A framework-free `src/core/` engine handles tokenizers, language detection, rules, and the LLM call. React components in `src/components/` own UI state and render results. No server code.

**Tech Stack:** Vite, React, TypeScript, Tailwind CSS, Lucide, `js-tiktoken`, Vitest, Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-31-token-minifier-design.md`

## Global Constraints

- Next.js is not used; the chosen stack is Vite + React + TypeScript + Tailwind CSS + Lucide React.
- Token counts use `js-tiktoken` with `o200k_base` and `cl100k_base`.
- The AI system prompt is the spec's exact text, verbatim.
- API keys live in `localStorage` and are sent only to the user's chosen OpenAI-compatible endpoint.
- Core modules never import React or DOM APIs.
- Protected spans and negation words survive compression.

## Review Focus

- A greeting that is part of the request ("Hello world app", "thank you note") must not be deleted.
- Code, URLs, paths, quoted literals, and placeholders containing words like `please` or `the` must come back byte-for-byte.
- Output that is not shorter, or is longer, must not be shown as saved.
- A failed AI request must show an actionable error and must not overwrite a previous successful output.
- Switching input, level, tokenizer, or mode after compressing must mark the output out of date.

---

### Task 1: Scaffold the repo

**Files:** `package.json`, `index.html`, `vite.config.ts`, `tsconfig*.json`, `src/main.tsx`, `src/index.css`, `.gitignore`

- [ ] Create the Vite React-TS project files, install runtime and dev dependencies, configure Tailwind v4 through `@tailwindcss/vite`, add Vitest with `jsdom` and Testing Library.
- [ ] Run `npm test -- --passWithNoTests` and `npm run build`; both pass before any feature work.
- [ ] Commit: `chore: scaffold vite react app`.

### Task 2: Tokenizer and savings math

**Files:** `src/core/tokenizer.ts`, `src/core/__tests__/tokenizer.test.ts`

**Interfaces:**
- Produces: `TokenizerId`, `TokenEncoder { encode(text: string): number[]; decode(tokens: number[]): string }`, `getTokenizer(id): Promise<TokenEncoder>`, `countTokens(encoder, text): number`, `savingsPercent(original, compressed): number`.

- [ ] Write failing tests: both encodings load; "use" is one token in both; `savingsPercent(100, 30) === 70`, `(300, 299) === 0.3`, `(10, 15)` is negative, `(0, 0) === 0`.
- [ ] Run tests and confirm failure.
- [ ] Implement lazy rank imports with module-level caching.
- [ ] Run the suite; passes.
- [ ] Commit: `feat(core): add tokenizer and savings math`.

### Task 3: Language detection

**Files:** `src/core/language.ts`, `src/core/__tests__/language.test.ts`

**Interfaces:**
- Produces: `LanguageInfo { code: LanguageCode; label: string; confidence: 'low' | 'medium' | 'high' }`, `detectLanguage(text): LanguageInfo`, `hasResidualIndonesian(text): boolean`.

- [ ] Write failing tests: the three presets detect as Indonesian, an English prompt detects as English, Japanese kana detects as Japanese, Spanish "por favor" case detects as Spanish, empty text is unknown.
- [ ] Implement script checks followed by stopword scoring.
- [ ] Test `hasResidualIndonesian` on "Tolong buatkan" and "Write TypeScript function"; passes.
- [ ] Commit: `feat(core): add language detection`.

### Task 4: Dictionary and rule compressor

**Files:** `src/core/dictionary.ts`, `src/core/ruleCompressor.ts`, `src/core/presets.ts`, tests in `src/core/__tests__/`

**Interfaces:**
- Produces: `CompressionLevel = 'balanced' | 'aggressive'`, `TranslationStatus = 'full' | 'partial' | 'none'`, `CompressOptions { level: CompressionLevel; encoder: TokenEncoder }`, `InstantResult { text: string; translation: TranslationStatus }`, `compressInstant(input, options): InstantResult`.
- Dictionary exports `TRANSLATION_RULES`, `COMPRESS_RULES` where `RewriteRule { pattern: RegExp; replacement: string; level?: CompressionLevel }`.

- [ ] Write failing tests for: "Hello, I would like you to please utilize the provided utility in order to demonstrate how to fix this bug. Thank you so much!" becoming shorter and containing `use` and `to show`; "Do not remove this. Never utilize it without testing." keeping `not`, `Never`, `without`; protected inline code, fenced code, URL, quoted literal, and path surviving unchanged while surrounding filler is removed; "Hello world app" and "write a thank you note" keeping their content; an equal-token synonym being skipped; both levels on all three presets, with every preset result not containing residual Indonesian; an unsupported language returning `translation: 'none'`.
- [ ] Implement span protection/restoration, translation rules first, token-checked compression rules for the active level, punctuation cleanup, sentence capitalization.
- [ ] Add the three Indonesian presets and verify outputs are English and token counts fall in both encodings.
- [ ] Run full suite; passes.
- [ ] Commit: `feat(core): add instant rule compressor`.

### Task 5: LLM compressor and settings

**Files:** `src/core/llmCompressor.ts`, `src/lib/settings.ts`, tests in `src/core/__tests__/llmCompressor.test.ts`, `src/lib/__tests__/settings.test.ts`

**Interfaces:**
- Produces: `SYSTEM_PROMPT`, `LlmConfig { endpoint: string; apiKey: string; model: string }`, `LlmErrorKind`, `LlmCompressionError`, `compressWithLlm(input, config, options?): Promise<string>`, `loadAiSettings(storage?)`, `saveAiSettings(settings, storage?)`.

- [ ] Write failing tests with injected fetch: request URL appends `/chat/completions` once, Authorization and model are sent, messages contain the exact system prompt and user prompt, response content is trimmed; 401, 429, network failure, and malformed response map to distinct readable errors; aborted request reports cancellation.
- [ ] Write settings tests: defaults load without storage, saved settings round-trip, corrupt JSON falls back.
- [ ] Implement timeout + external cancellation, error parsing, and provider presets for OpenRouter, OpenAI, Groq, DeepSeek, and Custom.
- [ ] Run full suite; passes.
- [ ] Commit: `feat(core): add BYOK llm compressor`.

### Task 6: Playground UI

**Files:** `src/components/Playground.tsx`, `TokenStats.tsx`, `TokenBreakdown.tsx`, `ApiKeyModal.tsx`, `src/lib/clipboard.ts`, `src/index.css`, component tests

- [ ] Add failing component tests: clicking a preset fills the input; Instant compress produces output and shows the token stats; editing output recalculates compressed tokens; changing input marks output out of date; no key in AI mode opens the settings dialog.
- [ ] Build the control bar, split-pane editors, token stats bar, token breakdown, preset chips, copy action with live feedback, quick-launch buttons, error banner, and native settings dialog.
- [ ] Apply the visual system: cool fog background, ink text, ultramarine primary, green savings; Bricolage Grotesque + JetBrains Mono; token-length bar as the single bold data display.
- [ ] Run full suite; passes.
- [ ] Commit: `feat(ui): build token minifier playground`.

### Task 7: Docs and final verification

**Files:** `README.md`, final fixes

- [ ] Write README: token tax explanation, modes, BYOK/localStorage/CORS caveats, how to run/test/build, directory map.
- [ ] Run `npm test`, `npm run build`, and a browser smoke test for both modes (mock AI request if no live key is available).
- [ ] Fix anything found; rerun checks.
- [ ] Commit: `docs: add readme and verification notes`.

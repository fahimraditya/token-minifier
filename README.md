# Token Minifier

**Tempel prompt panjang → dapat versi English yang lebih singkat → hemat token.**

Prompt berbahasa Indonesia sering dipecah jadi lebih banyak token daripada padanan English-nya. Token Minifier memadatkan prompt **sebelum** kamu kirim ke ChatGPT, Claude, Gemini, atau model lain, lalu menunjukkan berapa token yang dihemat.

![Demo Token Minifier: tempel prompt, klik Compress prompt, token turun 67 → 47](docs/demo.gif)

[![Coba langsung di browser](https://img.shields.io/badge/Coba_Langsung-Web_App-2438e8?style=for-the-badge&logo=googlechrome&logoColor=white)](https://fahimraditya.github.io/token-minifier/)
[![Download ekstensi Chrome](https://img.shields.io/badge/Download_Ekstensi-v0.1.0-10131a?style=for-the-badge&logo=googlechrome&logoColor=white)](https://github.com/fahimraditya/token-minifier/releases/latest)
[![License: MIT](https://img.shields.io/badge/License-MIT-0f8a57?style=for-the-badge)](LICENSE)

Tidak perlu install, tidak perlu daftar, tidak perlu API key untuk mode Instant.

## Cara pakai (3 langkah)

1. Buka **https://fahimraditya.github.io/token-minifier/** dari HP atau laptop.
2. Tempel promptmu di kotak kiri (boleh Bahasa Indonesia).
3. Klik **Compress prompt**, lalu klik **Copy to clipboard** dan tempel hasilnya di chatbot pilihanmu.

- **Instant** — gratis, offline, jalan di browser. Menghapus basa-basi dan frasa bertele-tele, lalu menerjemahkan Indonesia → English sejauh kamus frasanya mencakup. Kalau masih ada kata Indonesia yang belum dikenali, hasilnya ditandai **Partial translation**; bahasa lain ditandai **Not translated** dan dibiarkan apa adanya.
- **AI** — pakai API key sendiri (OpenRouter, OpenAI, Groq, DeepSeek, atau endpoint OpenAI-compatible lain) untuk menerjemahkan dan memadatkan prompt. Key disimpan hanya di browser kamu dan dikirim hanya ke provider yang kamu pilih.

> Hasil selalu bisa diedit sebelum dikirim. Kode, URL, path file, kutipan, HTML, dan placeholder tidak diubah. Negasi seperti `jangan`, `not`, `never` tetap dipertahankan.

## Ekstensi Chrome (v0.1.0)

Versi popup ekstensi ada di [Releases](https://github.com/fahimraditya/token-minifier/releases/latest). Ekstensi ini **belum ada di Chrome Web Store**, jadi dipasang manual lewat Developer mode — cocok untuk mencoba lebih dulu.

**File:** `token-minifier-extension-v0.1.0.zip` (Chrome desktop, Manifest V3).

### Pasang dalam 3 langkah

**Langkah 1 — Download ZIP**

![Langkah 1: klik Download pada file ZIP di halaman Releases](docs/install/step-1.png)

**Langkah 2 — Ekstrak ZIP, lalu buka `chrome://extensions`**

Klik kanan file ZIP → **Extract All** (atau Extract Here). Di Chrome, buka `chrome://extensions`, aktifkan **Developer mode**, lalu klik **Load unpacked**.

![Langkah 2: aktifkan Developer mode dan klik Load unpacked](docs/install/step-2.png)

**Langkah 3 — Pilih folder hasil ekstrak**

Pilih folder `token-minifier-extension-v0.1.0` yang berisi `manifest.json`, lalu klik **Select Folder**.

![Langkah 3: pilih folder hasil ekstrak yang berisi manifest.json](docs/install/step-3.png)

> **Penting:** Chrome tidak bisa memasang file ZIP mentah dengan drag & drop ke `chrome://extensions`. Ekstrak dulu, baru pilih foldernya. Setelah terpasang, sematkan ikon **Token Minifier** di toolbar Chrome supaya bisa dibuka kapan saja.

Di ekstensi, panggilan AI ke provider preset (OpenRouter, OpenAI, Groq, DeepSeek) tidak terkena CORS karena izin host sudah diminta di manifest. Endpoint custom tetap bergantung pada CORS provider tersebut. Key dan pengaturan lain tetap tersimpan di `localStorage` ekstensi.

## Kenapa bisa hemat token?

Tokenizer BPE dioptimalkan untuk English. Permintaan yang sama sering terpecah jadi lebih banyak token kalau ditulis dalam Bahasa Indonesia. Ini hasil nyata dari tiga contoh prompt bawaan di mode Instant (`o200k_base`):

![Grafik penghematan token: Casual request −35%, Coding task −30%, Verbose email −72%](docs/token-savings.svg)

| Contoh prompt | Original | Compressed | Hemat |
|---|---:|---:|---:|
| Casual request | 40 | 26 | **−35%** |
| Coding task | 67 | 47 | **−30%** |
| Verbose email | 69 | 19 | **−72%** |

Semakin panjang prompt dan semakin banyak basa-basinya, semakin terasa penghematannya. Hitungan hanya mencakup teks prompt, bukan overhead chat template.

## Bisa jadi MCP / plugin?

**Bisa, tapi bukan jalur tercepat untuk orang awam.**

- **Ekstensi browser** adalah jawaban paling pas untuk "langkah sebelum kirim": prompt dipadatkan dulu, baru ditempel ke chatbot. Versi v0.1.0 ini berupa popup; fase berikutnya bisa menyuntik tombol Compress langsung di halaman ChatGPT/Claude/Gemini.
- **MCP server** bisa dibuat karena engine di `src/core/` bebas React dan DOM. Pembungkusnya cukup mengekspos tool `compress_prompt(text, level?)` dengan API key dari environment. Tapi MCP dipakai host seperti Claude Desktop/Code atau Cursor — bukan oleh pengguna ChatGPT web biasa — dan tool baru terpanggil setelah pesan user masuk, jadi tidak selalu menghemat token pesan itu sendiri. Ini kanal developer, belum dibuat di repo ini.
- **Custom GPT / connector** butuh backend yang menyimpan API key di server (keluar dari model BYOK) dan tetap dipanggil setelah pesan user terkirim. Tidak direkomendasikan untuk v1.

## Verifikasi

- `npm test`: 7 file, 75 test lulus (termasuk validasi manifest ekstensi terhadap daftar provider).
- `npm run build`: build web (TypeScript + Vite) sukses.
- `npm run build:extension`: build popup + `release/token-minifier-extension-v0.1.0.zip` sukses.
- Smoke test web produksi (Chromium): preset "Casual request" 40 → 26 token (`−35%`), mode AI dengan mock endpoint lokal menampilkan hasil, viewport 390 px tanpa overflow horizontal.
- Smoke test ekstensi (Chrome for Testing, unpacked): popup 520 px tanpa overflow horizontal, header tanpa link yang rusak, mode Instant preset "Coding task" 67 → 47 token (`−30%`), mode AI dengan mock endpoint lokal berhasil dan pengaturan tersimpan di `localStorage`. Tidak ada error console.
- **Belum diverifikasi:** panggilan ke provider AI asli (tidak ada key yang dipakai) dan CORS provider live; browser selain Chrome/Chromium.

---

## English technical notes

Token Minifier is a static Vite + React 19 + TypeScript + Tailwind v4 app. No backend, no telemetry, no analytics.

### How it behaves

- Instant mode translates Indonesian as far as its curated phrase map allows; unsupported languages are left untouched and marked honestly.
- Compression only applies an English rewrite when it strictly reduces the token count for the selected tokenizer. Translation rules always run, even if the English is longer.
- Negations (`not`, `don't`, `never`, `without`, `jangan` → `do not`) are preserved.
- Code spans, fenced code blocks, URLs, file paths, quoted literals, HTML tags, and `{{placeholders}}` / `${placeholders}` are masked before rewriting and restored byte-for-byte.
- **Balanced** keeps articles; **Aggressive** also removes articles and intensifiers.
- Editing input, mode, level, or tokenizer after compressing marks the output **Out of date**. Editing the output recalculates the compressed token count live.
- AI mode uses the exact system prompt below, disables the compression-level control, and never overwrites a previous output when a request fails. It maps auth, rate-limit, not-found, server, network/CORS, timeout, and malformed responses to actionable messages.

<details>
<summary>AI system prompt (sent verbatim)</summary>

```text
You are a Semantic Prompt Compressor. Translate the user's input into English and compress it into the shortest possible telegraphic form while preserving 100% of the core intent, constraints, and technical terms. Rules: 1) Remove all pleasantries, filler words, and unnecessary articles (a, an, the). 2) Prefer common, short single-token English verbs/nouns (e.g., 'use' instead of 'utilize', 'fix' instead of 'rectify'). 3) Never drop negative constraints (not, don't, never, without). 4) Output ONLY the compressed English prompt, no explanations.
```

</details>

### BYOK, storage, and CORS

- AI mode calls an OpenAI-compatible `POST {endpoint}/chat/completions` directly from the browser. Presets exist for OpenRouter, OpenAI, Groq, DeepSeek, and a custom endpoint; endpoint and model are editable because providers retire model names.
- API key, endpoint, model, and provider are stored in `localStorage` under `token-minifier.ai-settings.v1`. They are sent only to the configured endpoint. Prompts and outputs live in memory for the current tab only.
- On the web, providers must allow cross-origin requests (CORS). In the extension, preset provider hosts are declared in `host_permissions`; custom endpoints still depend on provider CORS.
- Token counts cover prompt text only, not chat-template overhead. `cl100k_base` is an approximation for Claude and Llama models.

### Run and build

Requires Node.js 20 or newer.

```bash
npm install
npm run dev              # Vite dev server
npm test                 # Vitest suite
npm run build            # type-check + web build to dist/
npm run preview          # serve dist/ locally
npm run build:extension  # extension build + release/token-minifier-extension-v0.1.0.zip
```

The web output in `dist/` is fully static. The extension output is `dist-extension/`; the packaged ZIP is written to `release/` (both git-ignored). For Pages, the web base path is `/token-minifier/`; the extension build uses relative paths and `--mode extension`.

### Directory map

```text
src/
├── core/                    # framework-free engine, no React or DOM imports
│   ├── tokenizer.ts         # lazy js-tiktoken loading, counting, savings math
│   ├── language.ts          # script + stopword language heuristic
│   ├── dictionary.ts        # Indonesian → English rules, filler/synonym rules
│   ├── ruleCompressor.ts    # span protection, rule application, cleanup, restore
│   ├── llmCompressor.ts     # exact system prompt, BYOK client, error mapping
│   ├── presets.ts           # three Indonesian example prompts
│   └── __tests__/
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
├── extension/__tests__/     # manifest checks against provider presets
├── test/setup.ts            # Testing Library cleanup + dialog shim for jsdom
├── App.tsx
├── index.css                # Tailwind v4 theme (fog / ink / ultramarine / green)
└── main.tsx
extension/public/            # manifest.json, icons, favicon for the popup build
scripts/package-extension.mjs
vite.extension.config.ts
docs/demo.gif
docs/token-savings.svg
docs/install/step-{1,2,3}.png
```

### Bundle and release notes

- Web app JS ≈ 85 KB gzip, CSS ≈ 8 KB gzip. Tokenizer ranks load on demand: `o200k_base` ≈ 2.3 MB raw (≈ 1.15 MB gzip), `cl100k_base` ≈ 1.1 MB raw (≈ 510 KB gzip).
- Extension permissions: only host permissions for the four preset providers; no `tabs`, `activeTab`, or storage permissions. Prompts are not stored.
- The extension is distributed as a ZIP asset on GitHub Releases, not through the Chrome Web Store. The workflow in `.github/workflows/deploy.yml` tests and deploys the web app to GitHub Pages on every push to `main`; it does not publish the extension.

## License

[MIT](LICENSE) © 2026 Fahim Raditya.

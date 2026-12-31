import {
  Brain,
  Check,
  CircleAlert,
  Copy,
  ExternalLink,
  KeyRound,
  Languages,
  LoaderCircle,
  Minimize2,
  Scissors,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { compressWithLlm, LlmCompressionError } from "../core/llmCompressor";
import { PRESETS } from "../core/presets";
import {
  compressInstant,
  type CompressionLevel,
  type TranslationStatus,
} from "../core/ruleCompressor";
import {
  countTokens,
  getTokenizer,
  savingsPercent,
  TOKENIZERS,
  type TokenEncoder,
  type TokenizerId,
} from "../core/tokenizer";
import { detectLanguage } from "../core/language";
import { copyText } from "../lib/clipboard";
import {
  loadAiSettings,
  saveAiSettings,
  type AiSettings,
} from "../lib/settings";
import ApiKeyModal from "./ApiKeyModal";
import TokenBreakdown from "./TokenBreakdown";
import TokenStats from "./TokenStats";

type Mode = "instant" | "ai";

const MODES: Array<{ id: Mode; label: string; hint: string; icon: LucideIcon }> = [
  { id: "instant", label: "Instant", hint: "offline", icon: Zap },
  { id: "ai", label: "AI", hint: "BYOK", icon: Brain },
];

const LEVELS: Array<{ id: CompressionLevel; label: string }> = [
  { id: "balanced", label: "Balanced" },
  { id: "aggressive", label: "Aggressive" },
];

const segmentClass =
  "flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-ink-500 transition-colors peer-checked:bg-white peer-checked:text-ink-900 peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ultra-500 peer-disabled:cursor-not-allowed";

const fieldClass =
  "rounded-xl border border-fog-300 bg-white px-3 py-2 text-sm text-ink-900 focus:border-ultra-500 focus:outline-none focus:ring-2 focus:ring-ultra-100";

export default function Playground() {
  const isExtension = import.meta.env.MODE === "extension";
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [sourceText, setSourceText] = useState("");
  const [mode, setMode] = useState<Mode>("instant");
  const [level, setLevel] = useState<CompressionLevel>("balanced");
  const [tokenizerId, setTokenizerId] = useState<TokenizerId>("o200k_base");
  const [settings, setSettings] = useState<AiSettings>(() => loadAiSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [resultFor, setResultFor] = useState<string | null>(null);
  const [translation, setTranslation] = useState<TranslationStatus | null>(null);
  const [encoder, setEncoder] = useState<TokenEncoder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showBreakdown, setShowBreakdown] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const copyTimer = useRef<number | undefined>(undefined);
  const outputRef = useRef<HTMLElement>(null);

  function revealResult() {
    if (!isExtension) return;
    window.requestAnimationFrame(() => {
      outputRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }

  useEffect(() => {
    let alive = true;
    setEncoder(null);
    getTokenizer(tokenizerId)
      .then((loaded) => {
        if (alive) setEncoder(loaded);
      })
      .catch(() => {
        if (alive) setError("Could not load the tokenizer. Reload the page to try again.");
      });
    return () => {
      alive = false;
    };
  }, [tokenizerId]);

  useEffect(
    () => () => {
      abortRef.current?.abort();
      window.clearTimeout(copyTimer.current);
    },
    [],
  );

  const language = useMemo(() => detectLanguage(input), [input]);
  const signature = `${mode}|${level}|${tokenizerId}|${input}`;
  const stale = resultFor !== null && resultFor !== signature;
  const hasOutput = output.trim().length > 0;

  const liveTokens = encoder ? countTokens(encoder, input) : null;
  const sourceTokens = encoder && sourceText ? countTokens(encoder, sourceText) : 0;
  const outputTokens = encoder && output ? countTokens(encoder, output) : 0;
  const percent =
    encoder && sourceText ? savingsPercent(sourceTokens, outputTokens) : 0;

  function flashCopied() {
    setCopied(true);
    window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), 2000);
  }

  function applyPreset(text: string) {
    setInput(text);
    setError(null);
  }

  async function handleCompress() {
    setError(null);
    if (!input.trim()) {
      setError("Add a prompt first, or pick an example.");
      return;
    }

    if (mode === "ai") {
      if (
        !settings.apiKey.trim() ||
        !settings.endpoint.trim() ||
        !settings.model.trim()
      ) {
        setSettingsOpen(true);
        return;
      }

      const controller = new AbortController();
      abortRef.current?.abort();
      abortRef.current = controller;
      setBusy(true);
      try {
        const text = await compressWithLlm(
          input,
          {
            endpoint: settings.endpoint,
            apiKey: settings.apiKey,
            model: settings.model,
          },
          { signal: controller.signal },
        );
        setOutput(text);
        setSourceText(input);
        setTranslation("full");
        setResultFor(signature);
        setShowBreakdown(false);
        setCopied(false);
        revealResult();
      } catch (caught) {
        if (caught instanceof LlmCompressionError) {
          if (caught.kind !== "aborted") setError(caught.message);
        } else {
          setError("Compression failed. Try again.");
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          setBusy(false);
        }
      }
      return;
    }

    setBusy(true);
    try {
      const activeEncoder = encoder ?? (await getTokenizer(tokenizerId));
      if (!encoder) setEncoder(activeEncoder);
      const result = compressInstant(input, { level, encoder: activeEncoder });
      setOutput(result.text);
      setSourceText(input);
      setTranslation(result.translation);
      setResultFor(signature);
      setShowBreakdown(false);
      setCopied(false);
      revealResult();
    } catch {
      setError("Could not compress this prompt. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCopy() {
    if (!output) return;
    const ok = await copyText(output);
    if (ok) {
      flashCopied();
    } else {
      setError("Could not copy automatically. Select the prompt and copy it manually.");
    }
  }

  async function handleOpen(target: "chatgpt" | "claude") {
    if (!output) return;
    const url = target === "chatgpt" ? "https://chatgpt.com/" : "https://claude.ai/new";
    window.open(url, "_blank", "noopener,noreferrer");
    const ok = await copyText(output);
    if (ok) {
      flashCopied();
    } else {
      setError("Opened a new chat, but could not copy the prompt. Copy it manually.");
    }
  }

  function handleSaveSettings(next: AiSettings) {
    setSettings(next);
    const saved = saveAiSettings(next);
    setSettingsOpen(false);
    setError(
      saved
        ? null
        : "Settings work for this session, but this browser refused to save them.",
    );
  }

  const iconButtonClass =
    "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-700 transition-colors hover:bg-fog-100 hover:text-ink-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ultra-500 disabled:cursor-not-allowed disabled:opacity-40";

  const brand = (
    <>
      <span className="grid size-8 place-items-center rounded-xl bg-ink-900 text-white">
        <Scissors className="size-4" aria-hidden="true" />
      </span>
      <span className="text-base font-semibold tracking-tight">Token Minifier</span>
    </>
  );

  return (
    <div className={isExtension ? "min-h-dvh w-[520px] max-w-full" : "min-h-dvh"}>
      <header
        className={`mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 ${
          isExtension ? "pt-4" : "pt-6"
        }`}
      >
        {isExtension ? (
          <div className="flex items-center gap-2.5 text-ink-900">{brand}</div>
        ) : (
          <a
            href="/"
            className="flex items-center gap-2.5 rounded-xl text-ink-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ultra-500"
          >
            {brand}
          </a>
        )}
        <button
          type="button"
          onClick={() => setSettingsOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl border border-fog-300 bg-white px-3 py-2 text-sm font-medium text-ink-700 shadow-sm transition-colors hover:border-ultra-500 hover:text-ultra-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ultra-500"
        >
          <KeyRound className="size-4" aria-hidden="true" />
          AI settings
        </button>
      </header>

      <main
        className={`mx-auto w-full max-w-6xl px-4 sm:px-6 ${
          isExtension ? "pb-6 pt-4" : "pb-16 pt-8 sm:pt-10"
        }`}
      >
        {!isExtension && (
          <div className="max-w-2xl">
            <h1 className="text-4xl font-semibold leading-[1.05] tracking-[-0.03em] text-ink-900 sm:text-5xl">
              Cut the token tax.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-ink-500 sm:text-lg">
              Paste a prompt in your own language. Get terse English that costs fewer
              tokens — without dropping constraints, code, or negations.
            </p>
          </div>
        )}

        <section
          aria-label="Compression controls"
          className={`${
            isExtension ? "" : "mt-8"
          } rounded-2xl border border-fog-300 bg-white p-3 shadow-[0_1px_2px_rgba(16,19,26,0.05),0_8px_24px_-12px_rgba(16,19,26,0.12)] sm:p-4`}
        >
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div className="flex flex-wrap items-end gap-x-5 gap-y-4">
              <fieldset>
                <legend className="sr-only">Mode</legend>
                <div className="inline-flex rounded-xl bg-fog-100 p-1">
                  {MODES.map(({ id, label, hint, icon: Icon }) => (
                    <label key={id} className="relative">
                      <input
                        type="radio"
                        name="mode"
                        value={id}
                        checked={mode === id}
                        onChange={() => {
                          setMode(id);
                          setError(null);
                        }}
                        className="peer sr-only"
                      />
                      <span className={segmentClass}>
                        <Icon className="size-4" aria-hidden="true" />
                        {label}
                        <span className="text-xs font-normal text-ink-400">{hint}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <fieldset disabled={mode === "ai"} className={mode === "ai" ? "opacity-50" : ""}>
                <legend className="mb-1 text-xs font-medium text-ink-500">
                  Compression level
                </legend>
                <div className="inline-flex rounded-xl bg-fog-100 p-1">
                  {LEVELS.map(({ id, label }) => (
                    <label key={id} className="relative">
                      <input
                        type="radio"
                        name="level"
                        value={id}
                        checked={level === id}
                        onChange={() => setLevel(id)}
                        className="peer sr-only"
                      />
                      <span className={segmentClass}>{label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <label className="block">
                <span className="mb-1 block text-xs font-medium text-ink-500">
                  Tokenizer
                </span>
                <select
                  value={tokenizerId}
                  onChange={(event) => setTokenizerId(event.target.value as TokenizerId)}
                  className={`${fieldClass} h-[2.375rem] pr-8`}
                >
                  {TOKENIZERS.map((tokenizer) => (
                    <option key={tokenizer.id} value={tokenizer.id}>
                      {tokenizer.label} ({tokenizer.detail})
                    </option>
                  ))}
                </select>
              </label>
              {mode === "ai" && (
                <p className="hidden pb-2 text-xs text-ink-400 sm:block">
                  Compression level is fixed in AI mode.
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => void handleCompress()}
              disabled={busy}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-ultra-600 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_1px_0_rgba(255,255,255,0.15)_inset,0_8px_16px_-8px_rgba(32,54,214,0.7)] transition-colors hover:bg-ultra-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ultra-500 disabled:cursor-wait disabled:opacity-70"
            >
              {busy ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Minimize2 className="size-4" aria-hidden="true" />
              )}
              {busy ? "Compressing…" : "Compress prompt"}
            </button>
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-3 rounded-xl border border-danger-600/20 bg-danger-100 px-4 py-3 text-sm text-danger-700"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p className="flex-1 leading-relaxed">{error}</p>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="rounded-md p-0.5 text-danger-700 hover:bg-danger-600/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger-700"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <section
            aria-labelledby="input-heading"
            className="flex flex-col rounded-2xl border border-fog-300 bg-white shadow-[0_1px_2px_rgba(16,19,26,0.05)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-fog-200 px-4 py-3 sm:px-5">
              <h2 id="input-heading" className="text-sm font-semibold text-ink-900">
                Original prompt
              </h2>
              {input.trim() ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-fog-100 px-2.5 py-1 text-xs text-ink-700">
                  <Languages className="size-3.5" aria-hidden="true" />
                  {language.label} · likely
                </span>
              ) : (
                <span className="text-xs text-ink-400">Language detected as you type</span>
              )}
            </div>

            <div className="px-4 pt-4 sm:px-5">
              <div className="flex flex-wrap gap-2" role="group" aria-label="Example prompts">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.text)}
                    aria-label={preset.label}
                    aria-pressed={input === preset.text}
                    title={preset.description}
                    className="rounded-full border border-fog-300 bg-white px-3 py-1 text-xs font-medium text-ink-700 transition-colors hover:border-ultra-500 hover:text-ultra-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ultra-500 aria-pressed:border-ultra-500 aria-pressed:bg-ultra-100 aria-pressed:text-ultra-700"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              aria-label="Your prompt"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Paste a prompt, or start from an example…"
              spellCheck={false}
              className={`${
                isExtension ? "min-h-44" : "min-h-64"
              } w-full flex-1 resize-y bg-transparent px-4 py-4 text-[0.95rem] leading-relaxed text-ink-900 placeholder:text-ink-400 focus:outline-none sm:px-5`}
            />

            <div className="flex items-center justify-between gap-3 border-t border-fog-200 px-4 py-2.5 text-xs text-ink-500 sm:px-5">
              <span>Live token count</span>
              <span className="font-mono text-ink-700">
                Tokens: {liveTokens === null ? "…" : liveTokens}
              </span>
            </div>
          </section>

          <section
            ref={outputRef}
            aria-labelledby="output-heading"
            aria-busy={busy}
            className="flex flex-col rounded-2xl border border-fog-300 bg-white shadow-[0_1px_2px_rgba(16,19,26,0.05)]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-fog-200 px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="output-heading" className="text-sm font-semibold text-ink-900">
                  Compressed output
                </h2>
                {hasOutput && stale && (
                  <span className="rounded-full bg-warn-100 px-2.5 py-1 text-xs font-medium text-warn-700">
                    Out of date
                  </span>
                )}
                {hasOutput && !stale && translation === "partial" && (
                  <span className="rounded-full bg-warn-100 px-2.5 py-1 text-xs font-medium text-warn-700">
                    Partial translation
                  </span>
                )}
                {hasOutput && !stale && translation === "none" && (
                  <span className="rounded-full bg-warn-100 px-2.5 py-1 text-xs font-medium text-warn-700">
                    Not translated
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => void handleCopy()}
                disabled={!hasOutput}
                className={iconButtonClass}
              >
                {copied ? (
                  <Check className="size-3.5 text-save-600" aria-hidden="true" />
                ) : (
                  <Copy className="size-3.5" aria-hidden="true" />
                )}
                {copied ? "Copied" : "Copy to clipboard"}
              </button>
            </div>

            <textarea
              aria-label="Compressed prompt"
              value={output}
              onChange={(event) => setOutput(event.target.value)}
              placeholder="Your compressed English prompt will appear here. You can edit it before copying."
              spellCheck={false}
              className={`${
                isExtension ? "min-h-44" : "min-h-64"
              } w-full flex-1 resize-y bg-transparent px-4 py-4 text-[0.95rem] leading-relaxed text-ink-900 placeholder:text-ink-400 focus:outline-none sm:px-5`}
            />

            {hasOutput && !stale && translation === "partial" && (
              <p className="mx-4 mb-3 rounded-xl bg-warn-100/70 px-3 py-2 text-xs leading-relaxed text-warn-700 sm:mx-5">
                Instant mode translated what it knows. Some Indonesian remains — edit the
                output or switch to AI mode for a full rewrite.
              </p>
            )}
            {hasOutput && !stale && translation === "none" && (
              <p className="mx-4 mb-3 rounded-xl bg-warn-100/70 px-3 py-2 text-xs leading-relaxed text-warn-700 sm:mx-5">
                Instant mode only handles English and common Indonesian prompts, so this was
                left in its original language. Try AI mode for other languages.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-fog-200 px-4 py-2.5 sm:px-5">
              <span className="text-xs text-ink-500">
                {hasOutput ? "Edit freely — token counts update as you type." : "Nothing compressed yet."}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => void handleOpen("chatgpt")}
                  disabled={!hasOutput}
                  title="Copies the prompt and opens a new ChatGPT chat"
                  className={iconButtonClass}
                >
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                  Open in ChatGPT
                </button>
                <button
                  type="button"
                  onClick={() => void handleOpen("claude")}
                  disabled={!hasOutput}
                  title="Copies the prompt and opens a new Claude chat"
                  className={iconButtonClass}
                >
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                  Open in Claude
                </button>
              </div>
            </div>
          </section>
        </div>

        {hasOutput && encoder && (
          <div className="mt-4 space-y-3">
            <TokenStats
              original={sourceTokens}
              compressed={outputTokens}
              percent={percent}
              stale={stale}
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowBreakdown((value) => !value)}
                aria-expanded={showBreakdown}
                aria-controls="token-breakdown"
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-700 hover:bg-white hover:text-ink-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ultra-500"
              >
                {showBreakdown ? "Hide token breakdown" : "Show token breakdown"}
              </button>
            </div>
            {showBreakdown && (
              <div id="token-breakdown">
                <TokenBreakdown encoder={encoder} input={sourceText} output={output} />
              </div>
            )}
          </div>
        )}

        {!isExtension && (
          <footer className="mt-12 space-y-1 text-xs leading-relaxed text-ink-400">
            <p>
              Instant mode runs entirely in your browser. AI mode sends your prompt only to
              the provider you configure, using your own key.
            </p>
            <p>
              Counts use o200k_base and cl100k_base; non-OpenAI models are approximate. Chat
              template overhead is not included.
            </p>
          </footer>
        )}
      </main>

      <ApiKeyModal
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onSave={handleSaveSettings}
      />
    </div>
  );
}

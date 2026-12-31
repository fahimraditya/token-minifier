import {
  COMPRESS_RULES,
  TRANSLATION_RULES,
  type CompressionLevel,
  type RewriteRule,
} from "./dictionary";
import { detectLanguage, hasResidualIndonesian } from "./language";
import { countTokens, type TokenEncoder } from "./tokenizer";

export type { CompressionLevel };
export type TranslationStatus = "full" | "partial" | "none";

export interface CompressOptions {
  level: CompressionLevel;
  encoder: TokenEncoder;
}

export interface InstantResult {
  text: string;
  translation: TranslationStatus;
}

const SPAN_OPEN = "\uFDD0";
const SPAN_CLOSE = "\uFDD1";
const SPAN_PATTERN = new RegExp(`${SPAN_OPEN}(\\d+)${SPAN_CLOSE}`, "g");

// One alternation so spans can never be nested: once a span matches, scanning
// resumes after it. Quoted text therefore keeps any backticks or tags inside it.
const PROTECTED_SPAN = new RegExp(
  [
    /```[\s\S]*?```|~~~[\s\S]*?~~~/u,
    /`[^`\n]+`/u,
    /<\/?[A-Za-z][^>\n]*>|<!--[\s\S]*?-->/u,
    /https?:\/\/[^\s<>"')]*[^\s<>"'.,;:!?)]/u,
    /www\.[^\s<>"')]*[^\s<>"'.,;:!?)]/u,
    /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/u,
    /\{\{[^{}\n]*\}\}/u,
    /\$\{[^{}\n]*\}/u,
    /[A-Za-z]:\\[^\s]+/u,
    /(?:\.{1,2}\/)[^\s,;:!?)]+/u,
    /\b(?:[\w.-]+\/)+[\w.-]+\.\w{1,8}\b/u,
    /\b[\w-]+\.(?:tsx?|jsx?|mjs|cjs|json|md|css|scss|html|py|go|rs|java|rb|php|sh|zsh|ya?ml|toml|lock|txt|csv|sql|svg|png|jpe?g|gif|webp|pdf|env)\b/iu,
    /"[^"\n]*"/u,
    /“[^”\n]*”/u,
    /‘[^’\n]*’/u,
    /(?<![\p{L}\p{N}])'(?:[^'\\\n]|\\.)*'(?![\p{L}\p{N}])/u,
  ]
    .map((pattern) => `(?:${pattern.source})`)
    .join("|"),
  "gu",
);

function protect(text: string): { masked: string; spans: string[] } {
  const spans: string[] = [];
  const masked = text.replace(PROTECTED_SPAN, (match) => {
    const placeholder = `${SPAN_OPEN}${spans.length}${SPAN_CLOSE}`;
    spans.push(match);
    return placeholder;
  });
  return { masked, spans };
}

function restore(text: string, spans: string[]): string {
  return text.replace(SPAN_PATTERN, (_, index: string) => spans[Number(index)] ?? "");
}

function expandReplacement(replacement: string, groups: Array<string | undefined>): string {
  return replacement.replace(/\$(\d+)/g, (_, index: string) => groups[Number(index) - 1] ?? "");
}

function applyRule(
  text: string,
  rule: RewriteRule,
  encoder?: TokenEncoder,
): string {
  const pattern = new RegExp(
    rule.pattern.source,
    rule.pattern.flags.includes("g") ? rule.pattern.flags : `${rule.pattern.flags}g`,
  );

  return text.replace(pattern, (...args: unknown[]) => {
    const match = args[0] as string;
    const groups = args.slice(1, -2) as Array<string | undefined>;
    const replacement = expandReplacement(rule.replacement, groups);
    if (
      encoder &&
      countTokens(encoder, match) <= countTokens(encoder, replacement)
    ) {
      return match;
    }
    return replacement;
  });
}

function tidy(text: string): string {
  const lines = text.split("\n").map((line) =>
    line
      .replace(/[ \t]+/g, " ")
      .replace(/[ \t]+([,.;:!?])/g, "$1")
      .replace(/([,;:])(?=[,.;:!?])/g, "")
      .replace(/^[ \t]*[,;:.!?]+[ \t]*/, "")
      .trim(),
  );
  return lines
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function capitalizeSentences(text: string): string {
  return text.replace(/(^|[.!?]\s+)([a-z])/g, (_, lead: string, letter: string) =>
    `${lead}${letter.toUpperCase()}`,
  );
}

export function compressInstant(input: string, options: CompressOptions): InstantResult {
  const trimmed = input.trim();
  if (!trimmed) return { text: "", translation: "full" };

  const source = detectLanguage(trimmed);
  if (source.code !== "id" && source.code !== "en") {
    return { text: trimmed, translation: "none" };
  }

  const { masked, spans } = protect(trimmed);
  let text = masked;

  if (source.code === "id") {
    for (const rule of TRANSLATION_RULES) {
      text = applyRule(text, rule);
    }
  }

  for (const rule of COMPRESS_RULES) {
    if (rule.level === "aggressive" && options.level !== "aggressive") continue;
    text = applyRule(text, rule, options.encoder);
  }

  const cleaned = capitalizeSentences(tidy(text));

  if (!cleaned) {
    return {
      text: trimmed,
      translation: source.code === "id" ? "partial" : "full",
    };
  }

  const translation: TranslationStatus =
    source.code === "id" && hasResidualIndonesian(cleaned) ? "partial" : "full";

  return { text: restore(cleaned, spans), translation };
}

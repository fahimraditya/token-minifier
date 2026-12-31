export type TokenizerId = "o200k_base" | "cl100k_base";

export interface TokenEncoder {
  encode(text: string): number[];
  decode(tokens: number[]): string;
}

export const TOKENIZERS = [
  { id: "o200k_base", label: "GPT-4o", detail: "o200k_base" },
  { id: "cl100k_base", label: "Claude / Llama", detail: "cl100k_base approx" },
] as const satisfies ReadonlyArray<{
  id: TokenizerId;
  label: string;
  detail: string;
}>;

const encoders = new Map<TokenizerId, Promise<TokenEncoder>>();

export function getTokenizer(id: TokenizerId): Promise<TokenEncoder> {
  const cached = encoders.get(id);
  if (cached) return cached;

  const pending = loadTokenizer(id).catch((error: unknown) => {
    encoders.delete(id);
    throw error;
  });
  encoders.set(id, pending);
  return pending;
}

async function loadTokenizer(id: TokenizerId): Promise<TokenEncoder> {
  const [{ Tiktoken }, ranks] = await Promise.all([
    import("js-tiktoken/lite"),
    id === "o200k_base"
      ? import("js-tiktoken/ranks/o200k_base")
      : import("js-tiktoken/ranks/cl100k_base"),
  ]);
  const encoder = new Tiktoken(ranks.default);
  return {
    encode: (text) => encoder.encode(text),
    decode: (tokens) => encoder.decode(tokens),
  };
}

export function countTokens(encoder: TokenEncoder, text: string): number {
  if (!text) return 0;
  return encoder.encode(text).length;
}

export function savingsPercent(original: number, compressed: number): number {
  if (original <= 0) return 0;
  const percent = ((original - compressed) / original) * 100;
  return Math.abs(percent) < 10
    ? Math.round(percent * 10) / 10
    : Math.round(percent);
}

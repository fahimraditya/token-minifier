export const SYSTEM_PROMPT =
  "You are a Semantic Prompt Compressor. Translate the user's input into English and compress it into the shortest possible telegraphic form while preserving 100% of the core intent, constraints, and technical terms. Rules: 1) Remove all pleasantries, filler words, and unnecessary articles (a, an, the). 2) Prefer common, short single-token English verbs/nouns (e.g., 'use' instead of 'utilize', 'fix' instead of 'rectify'). 3) Never drop negative constraints (not, don't, never, without). 4) Output ONLY the compressed English prompt, no explanations.";

export interface LlmConfig {
  endpoint: string;
  apiKey: string;
  model: string;
}

export type LlmErrorKind =
  | "config"
  | "auth"
  | "rate-limit"
  | "not-found"
  | "request"
  | "network"
  | "timeout"
  | "server"
  | "invalid-response"
  | "aborted";

export type FetchLike = (
  url: string,
  init: RequestInit,
) => Promise<Pick<Response, "ok" | "status" | "json">>;

export interface LlmOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  fetchImpl?: FetchLike;
}

export class LlmCompressionError extends Error {
  readonly kind: LlmErrorKind;

  constructor(kind: LlmErrorKind, message: string) {
    super(message);
    this.name = "LlmCompressionError";
    this.kind = kind;
  }
}

export function buildChatCompletionsUrl(endpoint: string): string {
  const base = endpoint.trim().replace(/\/+$/, "");
  if (!base) return "";
  return /\/chat\/completions$/i.test(base) ? base : `${base}/chat/completions`;
}

function detailFrom(data: unknown): string {
  if (!data || typeof data !== "object") return "";
  const record = data as { error?: unknown; message?: unknown };
  const candidate =
    typeof record.error === "string"
      ? record.error
      : record.error && typeof record.error === "object" &&
          typeof (record.error as { message?: unknown }).message === "string"
        ? ((record.error as { message: string }).message)
        : typeof record.message === "string"
          ? record.message
          : "";
  return candidate.replace(/\s+/g, " ").trim().slice(0, 200);
}

function statusError(status: number, detail: string): LlmCompressionError {
  if (status === 401 || status === 403) {
    return new LlmCompressionError(
      "auth",
      "API key rejected. Check the key for this provider.",
    );
  }
  if (status === 429) {
    return new LlmCompressionError(
      "rate-limit",
      "Rate limit reached. Wait a moment, then try again.",
    );
  }
  if (status === 404) {
    return new LlmCompressionError(
      "not-found",
      "Endpoint or model not found. Check both in AI settings.",
    );
  }
  if (status >= 500) {
    return new LlmCompressionError(
      "server",
      `Provider error (${status}). Try again shortly.`,
    );
  }
  return new LlmCompressionError(
    "request",
    `Provider rejected the request (${status}).${detail ? ` ${detail}` : ""}`,
  );
}

function contentFrom(data: unknown): string | null {
  if (!data || typeof data !== "object") return null;
  const choices = (data as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) return null;
  const first = choices[0] as { message?: { content?: unknown } } | undefined;
  return typeof first?.message?.content === "string" ? first.message.content : null;
}

export async function compressWithLlm(
  input: string,
  config: LlmConfig,
  options: LlmOptions = {},
): Promise<string> {
  const endpoint = config.endpoint.trim();
  const apiKey = config.apiKey.trim();
  const model = config.model.trim();

  if (!endpoint || !apiKey || !model) {
    throw new LlmCompressionError(
      "config",
      "Add an endpoint, API key, and model in AI settings.",
    );
  }
  if (!input.trim()) {
    throw new LlmCompressionError("config", "Enter a prompt before compressing.");
  }
  if (options.signal?.aborted) {
    throw new LlmCompressionError("aborted", "Compression cancelled.");
  }

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, options.timeoutMs ?? 60_000);
  const onAbort = () => controller.abort();
  options.signal?.addEventListener("abort", onAbort, { once: true });
  const fetchImpl = options.fetchImpl ?? fetch;

  try {
    const response = await fetchImpl(buildChatCompletionsUrl(endpoint), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: input },
        ],
        temperature: 0,
      }),
      signal: controller.signal,
    });

    let data: unknown = null;
    let unreadable = false;
    try {
      data = await response.json();
    } catch {
      unreadable = true;
    }

    if (!response.ok) {
      throw statusError(response.status, detailFrom(data));
    }
    if (unreadable) {
      throw new LlmCompressionError(
        "invalid-response",
        "Provider returned an unreadable response. Check the endpoint and model.",
      );
    }

    const content = contentFrom(data);
    if (!content || !content.trim()) {
      throw new LlmCompressionError(
        "invalid-response",
        "Provider returned no compressed prompt. Check that the model supports chat completions.",
      );
    }
    return content.trim();
  } catch (error) {
    if (error instanceof LlmCompressionError) throw error;
    if (options.signal?.aborted) {
      throw new LlmCompressionError("aborted", "Compression cancelled.");
    }
    if (timedOut) {
      throw new LlmCompressionError(
        "timeout",
        "Provider took too long to respond. Try again or choose a faster model.",
      );
    }
    throw new LlmCompressionError(
      "network",
      "Could not reach provider. Check your connection, endpoint, or whether it allows browser requests (CORS).",
    );
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener("abort", onAbort);
  }
}

import { describe, expect, it, vi } from "vitest";
import {
  LlmCompressionError,
  SYSTEM_PROMPT,
  buildChatCompletionsUrl,
  compressWithLlm,
  type FetchLike,
  type LlmConfig,
} from "../llmCompressor";

const config: LlmConfig = {
  endpoint: "https://api.example.com/v1",
  apiKey: "sk-test-secret",
  model: "model-x",
};

function jsonResponse(status: number, data: unknown): Awaited<ReturnType<FetchLike>> {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  };
}

async function rejection(promise: Promise<unknown>): Promise<LlmCompressionError> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof LlmCompressionError) return error;
    throw error;
  }
  throw new Error("Expected compressWithLlm to reject");
}

describe("SYSTEM_PROMPT", () => {
  it("is the exact instruction from the spec", () => {
    expect(SYSTEM_PROMPT).toBe(
      "You are a Semantic Prompt Compressor. Translate the user's input into English and compress it into the shortest possible telegraphic form while preserving 100% of the core intent, constraints, and technical terms. Rules: 1) Remove all pleasantries, filler words, and unnecessary articles (a, an, the). 2) Prefer common, short single-token English verbs/nouns (e.g., 'use' instead of 'utilize', 'fix' instead of 'rectify'). 3) Never drop negative constraints (not, don't, never, without). 4) Output ONLY the compressed English prompt, no explanations.",
    );
  });
});

describe("buildChatCompletionsUrl", () => {
  it("appends the path once", () => {
    expect(buildChatCompletionsUrl("https://api.example.com/v1")).toBe(
      "https://api.example.com/v1/chat/completions",
    );
    expect(buildChatCompletionsUrl("https://api.example.com/v1/")).toBe(
      "https://api.example.com/v1/chat/completions",
    );
    expect(buildChatCompletionsUrl("https://api.example.com/v1/chat/completions")).toBe(
      "https://api.example.com/v1/chat/completions",
    );
  });
});

describe("compressWithLlm", () => {
  it("sends the configured request and returns trimmed content", async () => {
    let seenUrl = "";
    let seenInit: RequestInit | undefined;
    const fetchImpl: FetchLike = async (url, init) => {
      seenUrl = url;
      seenInit = init;
      return jsonResponse(200, {
        choices: [{ message: { content: "  Fix bug. Keep tests green. \n" } }],
      });
    };

    const result = await compressWithLlm("Perbaiki bug ini, jangan hapus tes.", config, {
      fetchImpl,
    });

    expect(result).toBe("Fix bug. Keep tests green.");
    expect(seenUrl).toBe("https://api.example.com/v1/chat/completions");
    expect(seenInit?.method).toBe("POST");
    expect(seenInit?.headers).toEqual({
      Authorization: "Bearer sk-test-secret",
      "Content-Type": "application/json",
    });
    expect(JSON.parse(String(seenInit?.body))).toEqual({
      model: "model-x",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: "Perbaiki bug ini, jangan hapus tes." },
      ],
      temperature: 0,
    });
  });

  it("rejects missing settings without calling the provider", async () => {
    const fetchImpl = vi.fn<FetchLike>();
    await expect(
      compressWithLlm("Hi", { ...config, apiKey: "  " }, { fetchImpl }),
    ).rejects.toMatchObject({ kind: "config" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it.each([
    [401, "auth"],
    [429, "rate-limit"],
    [404, "not-found"],
    [500, "server"],
    [400, "request"],
  ] as const)("maps HTTP %s to %s", async (status, kind) => {
    const fetchImpl: FetchLike = async () =>
      jsonResponse(status, { error: { message: "provider detail" } });

    const error = await compressWithLlm("Hi", config, { fetchImpl }).catch(
      (caught: unknown) => caught,
    );
    expect(error).toBeInstanceOf(LlmCompressionError);
    expect((error as LlmCompressionError).kind).toBe(kind);
    expect((error as LlmCompressionError).message.length).toBeGreaterThan(8);
  });

  it("explains auth and rate-limit failures", async () => {
    const unauthorized = await rejection(
      compressWithLlm("Hi", config, {
        fetchImpl: async () => jsonResponse(401, { error: { message: "bad key" } }),
      }),
    );
    expect(unauthorized.message).toMatch(/API key rejected/);

    const limited = await rejection(
      compressWithLlm("Hi", config, {
        fetchImpl: async () => jsonResponse(429, { error: { message: "slow down" } }),
      }),
    );
    expect(limited.message).toMatch(/Rate limit/);
  });

  it("mentions CORS and connectivity for a network failure", async () => {
    const error = await compressWithLlm("Hi", config, {
      fetchImpl: async () => {
        throw new TypeError("Failed to fetch");
      },
    }).catch((caught: unknown) => caught);

    expect(error).toMatchObject({ kind: "network" });
    expect((error as LlmCompressionError).message).toMatch(/CORS|connection/i);
  });

  it("rejects malformed or empty responses", async () => {
    for (const data of [{}, { choices: [] }, { choices: [{ message: { content: "  " } }] }]) {
      await expect(
        compressWithLlm("Hi", config, {
          fetchImpl: async () => jsonResponse(200, data),
        }),
      ).rejects.toMatchObject({ kind: "invalid-response" });
    }

    await expect(
      compressWithLlm("Hi", config, {
        fetchImpl: async () => ({
          ok: true,
          status: 200,
          json: async () => {
            throw new SyntaxError("not json");
          },
        }),
      }),
    ).rejects.toMatchObject({ kind: "invalid-response" });
  });

  it("reports cancellation when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const fetchImpl = vi.fn<FetchLike>();

    await expect(
      compressWithLlm("Hi", config, { fetchImpl, signal: controller.signal }),
    ).rejects.toMatchObject({ kind: "aborted" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("aborts an in-flight request when the caller cancels", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () =>
          reject(new DOMException("Aborted", "AbortError")),
        );
      });

    const pending = compressWithLlm("Hi", config, {
      fetchImpl,
      signal: controller.signal,
    });
    controller.abort();

    await expect(pending).rejects.toMatchObject({ kind: "aborted" });
  });

  it("times out a hanging provider", async () => {
    const fetchImpl: FetchLike = (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () =>
          reject(new DOMException("Aborted", "AbortError")),
        );
      });

    await expect(
      compressWithLlm("Hi", config, { fetchImpl, timeoutMs: 5 }),
    ).rejects.toMatchObject({ kind: "timeout" });
  });
});

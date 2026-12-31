import { describe, expect, it } from "vitest";
import {
  TOKENIZERS,
  countTokens,
  getTokenizer,
  savingsPercent,
  type TokenizerId,
} from "../tokenizer";

const ids = TOKENIZERS.map((tokenizer) => tokenizer.id);

describe("getTokenizer", () => {
  it.each(ids)("loads %s and counts 'use' as one token", async (id) => {
    const encoder = await getTokenizer(id);
    expect(countTokens(encoder, "use")).toBe(1);
    expect(encoder.decode(encoder.encode("use"))).toBe("use");
  });

  it("reuses the same encoder instance", async () => {
    const first = await getTokenizer("o200k_base" satisfies TokenizerId);
    const second = await getTokenizer("o200k_base");
    expect(second).toBe(first);
  });

  it("counts an empty string as zero tokens", async () => {
    const encoder = await getTokenizer("cl100k_base");
    expect(countTokens(encoder, "")).toBe(0);
  });
});

describe("savingsPercent", () => {
  it("rounds normal savings to a whole percentage", () => {
    expect(savingsPercent(100, 30)).toBe(70);
    expect(savingsPercent(1240, 390)).toBe(69);
  });

  it("keeps one decimal for small positive savings", () => {
    expect(savingsPercent(300, 299)).toBe(0.3);
  });

  it("is negative when the output grew", () => {
    expect(savingsPercent(10, 15)).toBe(-50);
  });

  it("is zero without original tokens", () => {
    expect(savingsPercent(0, 0)).toBe(0);
    expect(savingsPercent(0, 5)).toBe(0);
  });
});

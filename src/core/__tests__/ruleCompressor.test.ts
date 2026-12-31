import { beforeAll, describe, expect, it } from "vitest";
import { hasResidualIndonesian } from "../language";
import { PRESETS } from "../presets";
import { compressInstant, type CompressionLevel } from "../ruleCompressor";
import {
  countTokens,
  getTokenizer,
  type TokenEncoder,
  type TokenizerId,
} from "../tokenizer";

const tokenizerIds: TokenizerId[] = ["o200k_base", "cl100k_base"];
const levels: CompressionLevel[] = ["balanced", "aggressive"];
const encoders: Partial<Record<TokenizerId, TokenEncoder>> = {};

beforeAll(async () => {
  for (const id of tokenizerIds) {
    encoders[id] = await getTokenizer(id);
  }
});

function encoder(id: TokenizerId): TokenEncoder {
  return encoders[id]!;
}

const PRESET_OUTPUTS: Record<string, string> = {
  casual:
    "Write engaging Instagram caption for our milk coffee promo. Not too long, max 2 sentences, and include 3 hashtag options.",
  coding:
    "Write TypeScript email validation function. It returns true if valid, false if invalid. No external libraries, regex only. Also write unit tests for valid email, invalid, and empty input. Ensure code runs on Node.js 20.",
  email:
    "Can you attend team meeting Friday at 10:00 AM? Confirm your attendance before Thursday.",
};

describe("compressInstant on English", () => {
  it.each(tokenizerIds)(
    "removes pleasantries and multi-token words in both levels (%s)",
    (id) => {
      const input =
        "Hello, I would like you to please utilize the provided utility in order to demonstrate how to fix this bug. Thank you so much!";
      const options = { encoder: encoder(id) };
      const balanced = compressInstant(input, { ...options, level: "balanced" });
      const aggressive = compressInstant(input, { ...options, level: "aggressive" });

      expect(balanced.text).toBe("Use the provided utility to show how to fix this bug.");
      expect(aggressive.text).toBe("Use provided utility to show how to fix this bug.");
      for (const result of [balanced, aggressive]) {
        expect(result.translation).toBe("full");
        expect(countTokens(options.encoder, result.text)).toBeLessThan(
          countTokens(options.encoder, input),
        );
      }
    },
  );

  it.each(tokenizerIds)("keeps every negation (%s)", (id) => {
    const input =
      "Do not remove this. Never utilize it without testing. Do not skip validation.";
    const result = compressInstant(input, {
      level: "aggressive",
      encoder: encoder(id),
    });

    expect(result.text).toMatch(/\b(do not|don't) remove this/i);
    expect(result.text).toContain("Never use it without testing.");
    expect(result.text).toMatch(/\b(do not|don't) skip validation/i);
  });

  it("keeps greetings and thanks when they are part of the request", () => {
    const options = { level: "balanced" as const, encoder: encoder("o200k_base") };
    expect(compressInstant("Hello world app", options).text).toBe("Hello world app");
    expect(
      compressInstant("Write a thank you note to my manager.", options).text,
    ).toBe("Write a thank you note to my manager.");
  });

  it("skips a synonym when it does not reduce tokens for the active encoder", () => {
    const wordsAsTokens: TokenEncoder = {
      encode: (text) => text.trim().split(/\s+/).filter(Boolean).map(() => 1),
      decode: () => "",
    };
    const result = compressInstant("Please utilize this approach.", {
      level: "balanced",
      encoder: wordsAsTokens,
    });
    expect(result.text).toBe("Utilize this approach.");
  });

  it("returns empty output for whitespace input", () => {
    const result = compressInstant("   \n  ", {
      level: "balanced",
      encoder: encoder("o200k_base"),
    });
    expect(result).toEqual({ text: "", translation: "full" });
  });
});

describe("protected spans", () => {
  it("leaves inline code, URLs, quoted literals, and paths byte-for-byte intact", () => {
    const input =
      'Hello, in order to fix this, run `npm run build -- --mode production` and open https://example.com/a/b?x=1. Do not edit "src/core/tokenizer.ts" please.';
    const { text } = compressInstant(input, {
      level: "aggressive",
      encoder: encoder("cl100k_base"),
    });

    expect(text).toContain("`npm run build -- --mode production`");
    expect(text).toContain("https://example.com/a/b?x=1");
    expect(text).toContain('"src/core/tokenizer.ts"');
    expect(text).not.toContain("Hello");
    expect(text).not.toContain("in order to");
    expect(text).not.toContain("please");
    expect(text).toMatch(/do not edit/i);
  });

  it("leaves fenced code blocks and template placeholders untouched", () => {
    const fenced = "```ts\nconst article = 'in order to utilize the very thing';\n```";
    const input = `Please explain this. ${fenced} Then use {{ the_placeholder }} with ${"`in order to`"}. Thank you!`;
    const { text } = compressInstant(input, {
      level: "aggressive",
      encoder: encoder("o200k_base"),
    });

    expect(text).toContain(fenced);
    expect(text).toContain("{{ the_placeholder }}");
    expect(text).toContain("`in order to`");
    expect(text).toContain("Explain this.");
    expect(text).not.toContain("Please");
  });
});

describe("Indonesian presets", () => {
  for (const preset of PRESETS) {
    for (const level of levels) {
      it.each(tokenizerIds)(
        `compresses ${preset.id} (${level}, %s) to English and saves tokens`,
        (id) => {
          const active = encoder(id);
          const result = compressInstant(preset.text, { level, encoder: active });
          expect(result.text).toBe(PRESET_OUTPUTS[preset.id]);
          expect(result.translation).toBe("full");
          expect(hasResidualIndonesian(result.text)).toBe(false);
          expect(countTokens(active, result.text)).toBeLessThan(
            countTokens(active, preset.text),
          );
        },
      );
    }
  }
});

describe("translation limits", () => {
  it("marks partially translated Indonesian as partial", () => {
    const encoderO = encoder("o200k_base");
    const input = "Tolong buatkan aplikasi kasir untuk warung saya.";
    const result = compressInstant(input, { level: "balanced", encoder: encoderO });

    expect(result.translation).toBe("partial");
    expect(hasResidualIndonesian(result.text)).toBe(true);
    expect(result.text.startsWith("Write")).toBe(true);
  });

  it("leaves unsupported languages untouched and marks them as not translated", () => {
    const input = "Hola, por favor escribe un correo para mi jefe con una explicación clara.";
    const result = compressInstant(input, {
      level: "aggressive",
      encoder: encoder("cl100k_base"),
    });

    expect(result).toEqual({ text: input, translation: "none" });
  });

  it("never turns a non-empty prompt into empty output", () => {
    const result = compressInstant("Halo!", {
      level: "balanced",
      encoder: encoder("o200k_base"),
    });
    expect(result.text.length).toBeGreaterThan(0);
    expect(result.translation).toBe("partial");
  });
});

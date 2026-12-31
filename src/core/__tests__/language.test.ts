import { describe, expect, it } from "vitest";
import { detectLanguage, hasResidualIndonesian } from "../language";
import { PRESETS } from "../presets";

describe("detectLanguage", () => {
  it.each(PRESETS.map((preset) => [preset.label, preset.text]))(
    "detects %s as Indonesian",
    (_label, text) => {
      const result = detectLanguage(text);
      expect(result.code).toBe("id");
      expect(result.confidence).not.toBe("low");
    },
  );

  it("detects an English coding prompt", () => {
    const result = detectLanguage(
      "Write a TypeScript function that validates an email address. Return true if valid and false otherwise. Do not use external libraries.",
    );
    expect(result.code).toBe("en");
    expect(result.confidence).toBe("high");
  });

  it("detects short English commands", () => {
    expect(detectLanguage("fix bug").code).toBe("en");
  });

  it("detects a single Indonesian greeting with low confidence", () => {
    const result = detectLanguage("Halo");
    expect(result.code).toBe("id");
    expect(result.confidence).toBe("low");
  });

  it("detects Japanese kana", () => {
    expect(detectLanguage("こんにちは、メールを書いてください").code).toBe("ja");
  });

  it("detects Spanish", () => {
    expect(
      detectLanguage("Hola, por favor escribe un correo para mi jefe con una explicación clara.").code,
    ).toBe("es");
  });

  it("detects Cyrillic as Russian", () => {
    expect(detectLanguage("Привет, помоги мне написать письмо").code).toBe("ru");
  });

  it.each(["", "   ", "12345 !!!"])("returns unknown for %j", (text) => {
    expect(detectLanguage(text).code).toBe("unknown");
  });
});

describe("hasResidualIndonesian", () => {
  it("finds leftover Indonesian words", () => {
    expect(hasResidualIndonesian("Tolong buatkan fungsi ini")).toBe(true);
    expect(hasResidualIndonesian("Saya ingin belajar")).toBe(true);
  });

  it("accepts English text and names that look Indonesian", () => {
    expect(hasResidualIndonesian("Write a TypeScript function. Ask Dan.")).toBe(false);
  });
});

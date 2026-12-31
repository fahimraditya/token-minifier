import { describe, expect, it } from "vitest";
import {
  PROVIDERS,
  SETTINGS_STORAGE_KEY,
  defaultAiSettings,
  loadAiSettings,
  saveAiSettings,
  type SettingsStorage,
} from "../settings";

function memoryStorage(initial: Record<string, string> = {}): SettingsStorage & {
  data: Record<string, string>;
} {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

describe("defaultAiSettings", () => {
  it("uses the OpenRouter preset by default", () => {
    const settings = defaultAiSettings();
    expect(settings.provider).toBe("openrouter");
    expect(settings.endpoint).toBe("https://openrouter.ai/api/v1");
    expect(settings.model.length).toBeGreaterThan(0);
    expect(settings.apiKey).toBe("");
  });

  it("exposes all five providers", () => {
    expect(PROVIDERS.map((provider) => provider.id)).toEqual([
      "openrouter",
      "openai",
      "groq",
      "deepseek",
      "custom",
    ]);
  });
});

describe("settings storage", () => {
  it("round-trips settings under one key", () => {
    const storage = memoryStorage();
    const settings = {
      provider: "groq" as const,
      endpoint: "https://api.groq.com/openai/v1",
      model: "llama-test",
      apiKey: "gsk-secret",
    };

    expect(saveAiSettings(settings, storage)).toBe(true);
    expect(Object.keys(storage.data)).toEqual([SETTINGS_STORAGE_KEY]);
    expect(loadAiSettings(storage)).toEqual(settings);
  });

  it("falls back to defaults for missing or corrupt data", () => {
    expect(loadAiSettings(memoryStorage())).toEqual(defaultAiSettings());
    expect(
      loadAiSettings(memoryStorage({ [SETTINGS_STORAGE_KEY]: "{not json" })),
    ).toEqual(defaultAiSettings());
    expect(
      loadAiSettings(
        memoryStorage({ [SETTINGS_STORAGE_KEY]: JSON.stringify({ provider: "nope" }) }),
      ),
    ).toEqual(defaultAiSettings());
  });

  it("fills missing fields from the saved provider preset", () => {
    const storage = memoryStorage({
      [SETTINGS_STORAGE_KEY]: JSON.stringify({ provider: "deepseek", apiKey: "k" }),
    });
    const loaded = loadAiSettings(storage);
    expect(loaded.provider).toBe("deepseek");
    expect(loaded.endpoint).toBe("https://api.deepseek.com");
    expect(loaded.model).toBe("deepseek-chat");
    expect(loaded.apiKey).toBe("k");
  });

  it("reports when the browser refuses to save", () => {
    const storage: SettingsStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    expect(saveAiSettings(defaultAiSettings(), storage)).toBe(false);
  });
});

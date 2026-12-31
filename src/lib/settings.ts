export type ProviderId = "openrouter" | "openai" | "groq" | "deepseek" | "custom";

export interface ProviderPreset {
  id: ProviderId;
  label: string;
  endpoint: string;
  model: string;
}

export interface AiSettings {
  provider: ProviderId;
  endpoint: string;
  model: string;
  apiKey: string;
}

export interface SettingsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const SETTINGS_STORAGE_KEY = "token-minifier.ai-settings.v1";

// Defaults are editable in the UI because providers retire model names.
export const PROVIDERS: ProviderPreset[] = [
  {
    id: "openrouter",
    label: "OpenRouter",
    endpoint: "https://openrouter.ai/api/v1",
    model: "openai/gpt-4o-mini",
  },
  {
    id: "openai",
    label: "OpenAI",
    endpoint: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
  },
  {
    id: "groq",
    label: "Groq",
    endpoint: "https://api.groq.com/openai/v1",
    model: "llama-3.1-8b-instant",
  },
  {
    id: "deepseek",
    label: "DeepSeek",
    endpoint: "https://api.deepseek.com",
    model: "deepseek-chat",
  },
  {
    id: "custom",
    label: "Custom endpoint",
    endpoint: "",
    model: "",
  },
];

const DEFAULT_PROVIDER: ProviderId = "openrouter";

function providerPreset(id: ProviderId): ProviderPreset {
  return PROVIDERS.find((provider) => provider.id === id) ?? PROVIDERS[0];
}

function isProviderId(value: unknown): value is ProviderId {
  return PROVIDERS.some((provider) => provider.id === value);
}

function browserStorage(): SettingsStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function defaultAiSettings(provider: ProviderId = DEFAULT_PROVIDER): AiSettings {
  const preset = providerPreset(provider);
  return {
    provider: preset.id,
    endpoint: preset.endpoint,
    model: preset.model,
    apiKey: "",
  };
}

export function loadAiSettings(
  storage: SettingsStorage | null = browserStorage(),
): AiSettings {
  const fallback = defaultAiSettings();
  if (!storage) return fallback;

  let raw: string | null;
  try {
    raw = storage.getItem(SETTINGS_STORAGE_KEY);
  } catch {
    return fallback;
  }
  if (!raw) return fallback;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return fallback;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return fallback;

  const record = parsed as Record<string, unknown>;
  if (!isProviderId(record.provider)) return fallback;
  const preset = providerPreset(record.provider);

  return {
    provider: record.provider,
    endpoint: typeof record.endpoint === "string" ? record.endpoint : preset.endpoint,
    model: typeof record.model === "string" ? record.model : preset.model,
    apiKey: typeof record.apiKey === "string" ? record.apiKey : "",
  };
}

export function saveAiSettings(
  settings: AiSettings,
  storage: SettingsStorage | null = browserStorage(),
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

import { ShieldCheck, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  PROVIDERS,
  defaultAiSettings,
  type AiSettings,
  type ProviderId,
} from "../lib/settings";

interface ApiKeyModalProps {
  open: boolean;
  settings: AiSettings;
  onClose: () => void;
  onSave: (settings: AiSettings) => void;
}

const fieldClass =
  "w-full rounded-xl border border-fog-300 bg-white px-3 py-2 text-sm text-ink-900 placeholder:text-ink-400 focus:border-ultra-500 focus:outline-none focus:ring-2 focus:ring-ultra-100";

export default function ApiKeyModal({ open, settings, onClose, onSave }: ApiKeyModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<AiSettings>(settings);

  useEffect(() => {
    if (open) setDraft(settings);
  }, [open, settings]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handleProvider(provider: ProviderId) {
    setDraft((current) => ({
      ...defaultAiSettings(provider),
      apiKey: current.apiKey,
    }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSave({
      provider: draft.provider,
      endpoint: draft.endpoint.trim(),
      model: draft.model.trim(),
      apiKey: draft.apiKey.trim(),
    });
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="ai-settings-title"
      onClose={onClose}
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
      className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-2xl border border-fog-300 bg-white p-0 text-ink-900 shadow-2xl backdrop:bg-ink-900/40"
    >
      <form onSubmit={handleSubmit} className="flex flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-fog-200 px-5 py-4">
          <div>
            <h2 id="ai-settings-title" className="text-lg font-semibold tracking-tight">
              AI connection
            </h2>
            <p className="mt-1 text-sm text-ink-500">
              Use your own OpenAI-compatible provider key for AI mode.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-1.5 text-ink-500 hover:bg-fog-100 hover:text-ink-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ultra-500"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          <div>
            <label htmlFor="ai-provider" className="mb-1 block text-xs font-medium text-ink-700">
              Provider
            </label>
            <select
              id="ai-provider"
              value={draft.provider}
              onChange={(event) => handleProvider(event.target.value as ProviderId)}
              className={fieldClass}
            >
              {PROVIDERS.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ai-endpoint" className="mb-1 block text-xs font-medium text-ink-700">
              Endpoint
            </label>
            <input
              id="ai-endpoint"
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              placeholder="https://api.example.com/v1"
              value={draft.endpoint}
              onChange={(event) =>
                setDraft((current) => ({ ...current, endpoint: event.target.value }))
              }
              className={`${fieldClass} font-mono text-xs`}
            />
          </div>

          <div>
            <label htmlFor="ai-model" className="mb-1 block text-xs font-medium text-ink-700">
              Model
            </label>
            <input
              id="ai-model"
              type="text"
              autoComplete="off"
              spellCheck={false}
              placeholder="model-name"
              value={draft.model}
              onChange={(event) =>
                setDraft((current) => ({ ...current, model: event.target.value }))
              }
              className={`${fieldClass} font-mono text-xs`}
            />
          </div>

          <div>
            <label htmlFor="ai-key" className="mb-1 block text-xs font-medium text-ink-700">
              API key
            </label>
            <input
              id="ai-key"
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder="Paste your provider key"
              value={draft.apiKey}
              onChange={(event) =>
                setDraft((current) => ({ ...current, apiKey: event.target.value }))
              }
              className={`${fieldClass} font-mono text-xs`}
            />
          </div>

          <p className="flex items-start gap-2 rounded-xl bg-fog-100 px-3 py-2.5 text-xs leading-relaxed text-ink-500">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-save-600" aria-hidden="true" />
            <span>
              Your key is stored in this browser only and is sent only to the endpoint above.
              Some providers block browser requests (CORS); if AI mode fails to connect, try
              OpenRouter or a proxy you control.
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-fog-200 px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-sm font-medium text-ink-700 hover:bg-fog-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ultra-500"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-ultra-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-ultra-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ultra-500"
          >
            Save settings
          </button>
        </div>
      </form>
    </dialog>
  );
}

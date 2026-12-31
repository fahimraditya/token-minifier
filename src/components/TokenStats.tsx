interface TokenStatsProps {
  original: number;
  compressed: number;
  percent: number;
  stale: boolean;
}

export default function TokenStats({
  original,
  compressed,
  percent,
  stale,
}: TokenStatsProps) {
  const saved = percent > 0;
  const grew = percent < 0;
  const compressedWidth =
    original > 0 ? Math.max(2, Math.min(100, (compressed / original) * 100)) : 0;

  const badge = saved
    ? `−${percent}% tokens saved`
    : grew
      ? `+${Math.abs(percent)}% more tokens`
      : "No tokens saved";

  return (
    <section
      aria-label="Token savings"
      className="rounded-2xl border border-fog-300 bg-white p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p
          data-testid="stat-badge"
          className={`inline-flex items-center gap-2 rounded-full px-3 py-1 font-mono text-sm font-semibold ${
            saved
              ? "bg-save-100 text-save-700"
              : grew
                ? "bg-danger-100 text-danger-700"
                : "bg-fog-200 text-ink-700"
          }`}
        >
          <span
            aria-hidden="true"
            className={`size-2 rounded-full ${saved ? "bg-save-600" : grew ? "bg-danger-600" : "bg-ink-400"}`}
          />
          {badge}
        </p>

        <dl className="flex items-center gap-6 font-mono text-sm">
          <div className="flex items-baseline gap-2">
            <dt className="text-ink-500">Original</dt>
            <dd data-testid="stat-original" className="text-lg font-semibold text-ink-900">
              {original}
            </dd>
          </div>
          <div className="flex items-baseline gap-2">
            <dt className="text-ink-500">Compressed</dt>
            <dd
              data-testid="stat-compressed"
              className="text-lg font-semibold text-ink-900"
            >
              {compressed}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-4 space-y-1.5" aria-hidden="true">
        <div className="h-3.5 w-full overflow-hidden rounded-full bg-ink-900/10">
          <div className="h-full w-full rounded-full bg-ink-900/75" />
        </div>
        <div className="h-5 w-full overflow-hidden rounded-full bg-fog-200">
          <div
            className={`h-full rounded-full transition-[width] duration-300 ${
              saved ? "bg-save-600" : grew ? "bg-danger-600" : "bg-ink-400"
            }`}
            style={{ width: `${compressedWidth}%` }}
          />
        </div>
      </div>

      <p className="mt-2 text-xs text-ink-500">
        {stale
          ? "These numbers describe the previous compression. Compress again to refresh them."
          : saved
            ? "Top bar: original length. Bottom bar: compressed length."
            : "This compression did not shorten the prompt for the selected tokenizer."}
      </p>
    </section>
  );
}

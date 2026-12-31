import type { TokenEncoder } from "../core/tokenizer";

interface TokenBreakdownProps {
  encoder: TokenEncoder;
  input: string;
  output: string;
}

const MAX_VISIBLE = 120;

function TokenStrip({
  label,
  text,
  encoder,
}: {
  label: string;
  text: string;
  encoder: TokenEncoder;
}) {
  const ids = text ? encoder.encode(text) : [];
  const visible = ids.slice(0, MAX_VISIBLE);
  const hidden = ids.length - visible.length;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-xs font-semibold text-ink-700">{label}</h3>
        <span className="font-mono text-xs text-ink-500">{ids.length} tokens</span>
      </div>
      {ids.length === 0 ? (
        <p className="mt-2 text-xs text-ink-400">Nothing to split.</p>
      ) : (
        <ol className="mt-2 flex flex-wrap gap-1 font-mono text-xs">
          {visible.map((id, index) => {
            const piece = encoder
              .decode([id])
              .replace(/ /g, "␣")
              .replace(/\n/g, "↵")
              .replace(/\t/g, "⇥");
            return (
              <li
                key={index}
                className="rounded-md border border-fog-300 bg-fog-50 px-1.5 py-0.5 text-ink-700"
              >
                {piece || "∅"}
              </li>
            );
          })}
          {hidden > 0 && (
            <li className="rounded-md bg-fog-200 px-1.5 py-0.5 text-ink-500">
              +{hidden} more
            </li>
          )}
        </ol>
      )}
    </div>
  );
}

export default function TokenBreakdown({ encoder, input, output }: TokenBreakdownProps) {
  return (
    <section
      aria-label="Token breakdown"
      className="space-y-4 rounded-2xl border border-fog-300 bg-white p-4 sm:p-5"
    >
      <TokenStrip label="Original tokens" text={input} encoder={encoder} />
      <div className="h-px bg-fog-200" />
      <TokenStrip label="Compressed tokens" text={output} encoder={encoder} />
      <p className="text-xs text-ink-500">
        ␣ is a space, ↵ is a newline, ⇥ is a tab. Each chip is one token for the
        selected tokenizer.
      </p>
    </section>
  );
}

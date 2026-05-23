import type { IntelligenceMode, RiskFactor } from "@/lib/types";

interface RiskExplanationPanelProps {
  factors: RiskFactor[];
  mode: IntelligenceMode;
}

const contributionLabel = (value: number): string => `${Math.round(value * 100)}%`;

export function RiskExplanationPanel({ factors, mode }: RiskExplanationPanelProps) {
  return (
    <section className="rounded-xl border border-white/10 bg-black/28 p-3">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-300">Why this score?</h3>
      <div className="space-y-2">
        {factors.map((factor) => (
          <div key={factor.id} className="rounded-lg border border-white/10 bg-black/25 p-2">
            <div className="mb-1 flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-zinc-100">{factor.label}</p>
              <span className="text-[11px] text-zinc-300">{contributionLabel(factor.contribution)}</span>
            </div>
            <div className="h-1.5 rounded-full bg-zinc-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-amber-300 to-orange-400"
                style={{ width: `${Math.max(5, Math.round(factor.contribution * 100))}%` }}
              />
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">{factor.evidence}</p>
            {mode === "analyst" ? (
              <p className="mt-1 text-[10px] uppercase tracking-wide text-zinc-500">
                Contribution weight used in analyst view.
              </p>
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}

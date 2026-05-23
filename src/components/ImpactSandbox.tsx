import { AlertTriangle, ArrowRight, FlaskConical, ShieldCheck } from "lucide-react";
import { ConfidenceBadge } from "@/components/ConfidenceBadge";
import type { IntelligenceMode, SimulationInput } from "@/lib/types";

interface ImpactSandboxProps {
  input: SimulationInput | null;
  mode: IntelligenceMode;
}

const clamp = (value: number, min = 0, max = 1): number => Math.max(min, Math.min(max, value));

const riskPoint = (
  baseRisk: number,
  confidence: number,
  spillover: number,
  trendBoost: number,
  horizonMultiplier: number,
): number => {
  const momentum = confidence * 0.22 + spillover * 0.26 + trendBoost * 0.24;
  return clamp(baseRisk + momentum * horizonMultiplier);
};

const affectedSystems = (risk: number, spillover: number): string[] => {
  const systems = [
    { key: "mobility", score: risk * 0.92 + spillover * 0.35 },
    { key: "power", score: risk * 0.78 + spillover * 0.3 },
    { key: "communication", score: risk * 0.8 + spillover * 0.26 },
    { key: "hospitals", score: risk * 0.66 + spillover * 0.22 },
    { key: "water", score: risk * 0.62 + spillover * 0.28 },
    { key: "schools", score: risk * 0.54 + spillover * 0.2 },
  ];

  return systems
    .sort((left, right) => right.score - left.score)
    .slice(0, 6)
    .map((entry) => `${entry.key} (${Math.round(clamp(entry.score) * 100)}%)`);
};

const readableTrend = (trend: SimulationInput["trend"]): string => {
  if (trend === "rising") return "Rising";
  if (trend === "cooling") return "Cooling";
  return "Stable";
};

const assumptions = (input: SimulationInput): string[] => [
  `Scenario baseline seeded from live cluster ${input.clusterTitle}.`,
  `Risk momentum combines trend (${readableTrend(input.trend)}), confidence, and spillover pressure.`,
  `System impact is stress-weighted across mobility, power, communication, hospitals, water, and schools.`,
  "Outputs are for planning rehearsal and awareness, not deterministic prediction.",
];

export function ImpactSandbox({ input, mode }: ImpactSandboxProps) {
  if (!input) {
    return (
      <section className="rounded-2xl border border-dashed border-white/15 bg-black/22 p-4">
        <p className="text-xs text-zinc-500">
          Impact Sandbox is ready. Use “Simulate 24-hour impact” from an active event cluster to seed this scenario.
        </p>
      </section>
    );
  }

  const trendBoost = input.trend === "rising" ? 1 : input.trend === "cooling" ? -0.4 : 0.2;
  const curve = {
    h6: riskPoint(input.riskScore, input.confidenceScore, input.spilloverPressure, trendBoost, 0.45),
    h24: riskPoint(input.riskScore, input.confidenceScore, input.spilloverPressure, trendBoost, 0.95),
    h72: riskPoint(input.riskScore, input.confidenceScore, input.spilloverPressure, trendBoost, 1.25),
  };

  const systems = affectedSystems(curve.h24, input.spilloverPressure);
  const confidenceLabel =
    input.confidenceScore >= 0.78 ? "High" : input.confidenceScore >= 0.58 ? "Medium-high" : input.confidenceScore >= 0.35 ? "Medium" : "Low";

  return (
    <section className="space-y-3 rounded-2xl border border-cyan-400/25 bg-cyan-500/8 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="inline-flex items-center gap-1 text-[11px] uppercase tracking-wide text-cyan-200">
            <FlaskConical className="h-3.5 w-3.5" />
            Impact Sandbox
          </p>
          <h3 className="text-sm font-semibold text-zinc-100">{input.clusterTitle}</h3>
          <p className="text-xs text-zinc-400">
            Scenario simulation seeded from live cluster in {input.regionName}. This is not a prediction.
          </p>
        </div>
        <ConfidenceBadge label={confidenceLabel} score={input.confidenceScore} />
      </div>

      <div className="grid gap-2 sm:grid-cols-3">
        {[
          { label: "6h", value: curve.h6 },
          { label: "24h", value: curve.h24 },
          { label: "72h", value: curve.h72 },
        ].map((point) => (
          <div key={point.label} className="rounded-lg border border-white/10 bg-black/25 p-2">
            <p className="text-[10px] uppercase tracking-wide text-zinc-500">Projected {point.label} risk</p>
            <p className="mt-1 text-lg font-semibold text-zinc-100">{Math.round(point.value * 100)}%</p>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-white/10 bg-black/20 p-2">
        <p className="mb-1 text-[11px] uppercase tracking-wide text-zinc-500">Likely affected systems</p>
        <div className="grid gap-1 sm:grid-cols-2">
          {systems.map((system) => (
            <p key={system} className="inline-flex items-center gap-1 text-xs text-zinc-300">
              <ArrowRight className="h-3 w-3 text-cyan-300" />
              {system}
            </p>
          ))}
        </div>
      </div>

      <div className="rounded-lg border border-white/10 bg-black/20 p-2">
        <p className="mb-1 text-[11px] uppercase tracking-wide text-zinc-500">Assumptions used</p>
        {assumptions(input).map((item) => (
          <p key={item} className="text-xs text-zinc-300">
            • {item}
          </p>
        ))}
      </div>

      <div className="rounded-lg border border-white/10 bg-black/20 p-2">
        <p className="mb-1 inline-flex items-center gap-1 text-[11px] uppercase tracking-wide text-zinc-500">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
          Civilian safety brief
        </p>
        <p className="text-xs text-zinc-300">
          {input.trend === "rising"
            ? "Use conservative movement planning and verify local advisories before transit through affected corridors."
            : "Maintain active monitoring and verify route/service continuity before non-essential movement."}
        </p>
        {mode === "analyst" ? (
          <p className="mt-1 text-[11px] text-zinc-500">
            Inputs: risk {Math.round(input.riskScore * 100)}%, confidence {Math.round(input.confidenceScore * 100)}%, spillover {Math.round(input.spilloverPressure * 100)}%.
          </p>
        ) : null}
      </div>

      <p className="inline-flex items-center gap-1 text-[11px] text-zinc-400">
        <AlertTriangle className="h-3.5 w-3.5 text-amber-300" />
        Scenario simulation only. Not an official forecast or emergency directive.
      </p>
    </section>
  );
}

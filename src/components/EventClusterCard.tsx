import Link from "next/link";
import { ChevronDown, ChevronRight, Radio, TrendingDown, TrendingUp } from "lucide-react";
import { useMemo, useState } from "react";
import { ConfidenceBadge } from "@/components/ConfidenceBadge";
import { serializeSimulationInput, toSimulationInput } from "@/lib/risk/simulationInput";
import type { EventCluster, IntelligenceMode } from "@/lib/types";

interface EventClusterCardProps {
  cluster: EventCluster;
  mode: IntelligenceMode;
  onSelectRegion?: (regionId: string) => void;
}

const trendIcon = (trend: EventCluster["trend"]) => {
  if (trend === "rising") {
    return <TrendingUp className="h-3.5 w-3.5 text-red-300" />;
  }

  if (trend === "cooling") {
    return <TrendingDown className="h-3.5 w-3.5 text-cyan-300" />;
  }

  return <Radio className="h-3.5 w-3.5 text-zinc-300" />;
};

const toPercent = (value: number): string => `${Math.round(value * 100)}%`;

const trendTone = (trend: EventCluster["trend"]): string => {
  if (trend === "rising") return "text-red-200";
  if (trend === "cooling") return "text-cyan-200";
  return "text-zinc-300";
};

export function EventClusterCard({ cluster, mode, onSelectRegion }: EventClusterCardProps) {
  const [expanded, setExpanded] = useState(false);

  const simulationHref = useMemo(() => {
    const payload = toSimulationInput(cluster);
    return `/simulation-lab?${serializeSimulationInput(payload)}`;
  }, [cluster]);

  return (
    <article className="rounded-xl border border-white/10 bg-black/22 p-3">
      <div className="mb-2 flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            onSelectRegion?.(cluster.regionId);
            setExpanded((value) => !value);
          }}
          className="flex items-start gap-2 text-left"
        >
          {expanded ? (
            <ChevronDown className="mt-0.5 h-3.5 w-3.5 text-zinc-300" />
          ) : (
            <ChevronRight className="mt-0.5 h-3.5 w-3.5 text-zinc-300" />
          )}
          <div>
            <p className="text-xs font-semibold text-zinc-100">{cluster.title}</p>
            <p className="text-[11px] text-zinc-400">{cluster.regionName}</p>
          </div>
        </button>

        <span className={`inline-flex items-center gap-1 text-[11px] uppercase ${trendTone(cluster.trend)}`}>
          {trendIcon(cluster.trend)}
          {cluster.trend}
        </span>
      </div>

      <div className="mb-2 flex flex-wrap gap-1.5">
        {cluster.badges.map((badge) => (
          <span key={badge} className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] uppercase tracking-wide text-zinc-300">
            {badge}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 text-[11px] text-zinc-300">
        <p>Risk: <span className="text-zinc-100">{toPercent(cluster.riskScore)}</span></p>
        <p>Reports: <span className="text-zinc-100">{cluster.reportCount}</span></p>
        <p>Sources: <span className="text-zinc-100">{cluster.sourceCount}</span></p>
        <p>Updated: <span className="text-zinc-100">{cluster.updatedLabel}</span></p>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <ConfidenceBadge label={cluster.confidence.label} score={cluster.confidence.score} />
        <Link
          href={simulationHref}
          className="rounded-lg border border-cyan-400/35 bg-cyan-500/12 px-2 py-1 text-[11px] text-cyan-100 transition hover:bg-cyan-500/20"
        >
          Simulate 24-hour impact
        </Link>
      </div>

      <p className="mt-2 text-[11px] leading-relaxed text-zinc-400">{cluster.explanation}</p>

      {expanded ? (
        <div className="mt-2 rounded-lg border border-white/10 bg-black/20 p-2">
          <p className="mb-1 text-[10px] uppercase tracking-wide text-zinc-500">Raw alerts</p>
          <div className="space-y-1.5">
            {cluster.alerts.slice(0, mode === "analyst" ? 8 : 4).map((alert) => (
              <div key={alert.id} className="rounded-md border border-white/10 bg-black/25 p-1.5">
                <p className="text-[11px] text-zinc-200">{alert.message}</p>
                <p className="mt-0.5 text-[10px] text-zinc-500">
                  {alert.sourceLabel} · {Math.round(alert.severity * 100)}% severity
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </article>
  );
}

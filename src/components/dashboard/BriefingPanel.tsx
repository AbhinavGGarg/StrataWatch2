"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Brain, Clock3, ShieldAlert } from "lucide-react";
import { CivilianActionCard } from "@/components/CivilianActionCard";
import { ConfidenceBadge } from "@/components/ConfidenceBadge";
import { RiskExplanationPanel } from "@/components/RiskExplanationPanel";
import { RiskTrendChart } from "@/components/dashboard/RiskTrendChart";
import { generateBriefingText } from "@/lib/briefing";
import type {
  ConfidenceBreakdown,
  EventCluster,
  IntelligenceMode,
  RegionState,
  RiskFactor,
  Signal,
} from "@/lib/types";

interface BriefingPanelProps {
  selectedRegion: RegionState | null;
  signals: Signal[];
  formatSignalType: (type: Signal["type"]) => string;
  mode: IntelligenceMode;
  cluster: EventCluster | null;
  confidence: ConfidenceBreakdown | null;
  factors: RiskFactor[];
}

const riskBarColor = (risk: number): string => {
  if (risk >= 0.8) return "from-red-500 to-orange-500";
  if (risk >= 0.62) return "from-orange-500 to-amber-400";
  if (risk >= 0.36) return "from-amber-400 to-yellow-300";
  return "from-emerald-500 to-lime-300";
};

const formatRisk = (risk: number): string => `${Math.round(risk * 100)}%`;

const formatTimeAgo = (isoTimestamp: string): string => {
  const deltaMs = Date.now() - new Date(isoTimestamp).getTime();
  const deltaMinutes = Math.max(1, Math.round(deltaMs / 60000));

  if (deltaMinutes < 60) {
    return `${deltaMinutes}m ago`;
  }

  const deltaHours = Math.round(deltaMinutes / 60);
  return `${deltaHours}h ago`;
};

const riskLabel = (risk: number): string => {
  if (risk >= 0.8) return "Critical";
  if (risk >= 0.62) return "High";
  if (risk >= 0.36) return "Watch";
  return "Low";
};

const whatChanged = (cluster: EventCluster | null): string => {
  if (!cluster) {
    return "No dominant cluster shift detected in this region window.";
  }

  if (cluster.trend === "rising") {
    return `Report velocity is rising across ${cluster.sourceCount} sources with ${cluster.reportCount} corroborating alerts.`;
  }

  if (cluster.trend === "cooling") {
    return "Alert volume is cooling, but monitoring remains active for spillover effects.";
  }

  return "Signals are stable with steady corroboration in the current monitoring window.";
};

const whatToCheckNext = (cluster: EventCluster | null): string => {
  if (!cluster) {
    return "Check local advisories and route-service status before non-essential movement.";
  }

  if (cluster.trend === "rising") {
    return "Recheck mobility advisories, service continuity, and official guidance in the next 30-60 minutes.";
  }

  return "Track updates from at least two independent sources and monitor trend direction for changes.";
};

export function BriefingPanel({
  selectedRegion,
  signals,
  formatSignalType,
  mode,
  cluster,
  confidence,
  factors,
}: BriefingPanelProps) {
  return (
    <aside className="h-full min-h-0 overflow-y-auto rounded-3xl border border-white/10 bg-zinc-900/78 p-4 shadow-2xl shadow-black/30 backdrop-blur">
      <div className="mb-4">
        <div>
          <h2 className="text-sm font-semibold text-zinc-100">Civilian Safety Brief</h2>
          <p className="text-xs text-zinc-400">Transparent risk and confidence view for civilian awareness decisions</p>
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={selectedRegion?.id ?? "empty"}
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -12 }}
          transition={{ duration: 0.24 }}
          className="space-y-4"
        >
          {!selectedRegion ? (
            <div className="rounded-xl border border-dashed border-white/15 bg-black/25 p-6 text-center text-sm text-zinc-400">
              Monitoring global conflict heatmap. Select a region to open a local safety brief.
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-white/10 bg-black/30 p-3">
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div className="inline-flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-amber-300" />
                    <div>
                      <p className="text-sm font-semibold text-zinc-100">{selectedRegion.name}</p>
                      <p className="text-[11px] text-zinc-400">{cluster?.title ?? "No dominant cluster selected"}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-zinc-50">{formatRisk(selectedRegion.risk)}</p>
                    <p className="text-[10px] uppercase tracking-wide text-zinc-400">{riskLabel(selectedRegion.risk)}</p>
                  </div>
                </div>
                <div className="h-2 rounded-full bg-zinc-800">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${riskBarColor(selectedRegion.risk)}`}
                    style={{ width: `${Math.max(8, Math.round(selectedRegion.risk * 100))}%` }}
                  />
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <p className="text-xs leading-relaxed text-zinc-300">{generateBriefingText(selectedRegion)}</p>
                  {confidence ? <ConfidenceBadge label={confidence.label} score={confidence.score} /> : null}
                </div>
              </div>

              <section className="rounded-xl border border-white/10 bg-black/28 p-3">
                <div className="mb-2 flex items-center gap-1.5">
                  <Brain className="h-4 w-4 text-zinc-200" />
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-300">Key Drivers</h3>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedRegion.drivers.length === 0 ? (
                    <span className="text-xs text-zinc-500">No dominant drivers in the current window</span>
                  ) : (
                    selectedRegion.drivers.map((driver) => (
                      <span
                        key={driver}
                        className="rounded-full border border-orange-400/30 bg-orange-500/10 px-2 py-1 text-[11px] text-orange-200"
                      >
                        {formatSignalType(driver)}
                      </span>
                    ))
                  )}
                </div>
                <div className="mt-3">
                  <RiskTrendChart region={selectedRegion} />
                </div>
              </section>

              {mode === "civilian" ? (
                <section className="rounded-xl border border-white/10 bg-black/28 p-3">
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-300">Civilian Snapshot</h3>
                  <p className="text-xs text-zinc-300">
                    <span className="text-zinc-100">What changed:</span> {whatChanged(cluster)}
                  </p>
                  <p className="mt-2 text-xs text-zinc-300">
                    <span className="text-zinc-100">What to check next:</span> {whatToCheckNext(cluster)}
                  </p>
                </section>
              ) : (
                <section className="rounded-xl border border-white/10 bg-black/28 p-3">
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-300">Analyst View</h3>
                  <div className="space-y-1 text-xs text-zinc-300">
                    <p>Trend: {cluster?.trend ?? "stable"}</p>
                    <p>Spillover Pressure: {cluster ? `${Math.round(cluster.spilloverPressure * 100)}%` : "n/a"}</p>
                    <p>Top Driver: {cluster?.topDriver ?? "mixed"}</p>
                    <p>Confidence Formula: source count + report count + recency + diversity + agreement + data quality</p>
                    {confidence?.components.map((component) => (
                      <p key={component.key} className="text-[11px] text-zinc-400">
                        • {component.label}: {Math.round(component.contribution * 100)} contribution points
                      </p>
                    ))}
                  </div>
                </section>
              )}

              <RiskExplanationPanel factors={factors} mode={mode} />

              <section className="rounded-xl border border-white/10 bg-black/28 p-3">
                <div className="mb-2 flex items-center gap-1.5">
                  <Clock3 className="h-4 w-4 text-zinc-200" />
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-zinc-300">Recent Alerts</h3>
                </div>
                <div className="space-y-2">
                  {signals.length === 0 && selectedRegion.recentEvents.length === 0 ? (
                    <p className="text-xs text-zinc-500">No recent activity detected for this region.</p>
                  ) : (
                    <>
                      {[...new Set(selectedRegion.recentEvents)].slice(0, 3).map((event, index) => (
                        <p key={`${event}-${index}`} className="text-xs text-zinc-300">
                          • {event}
                        </p>
                      ))}
                      {signals.slice(0, 4).map((signal) => (
                        <p key={signal.id} className="text-xs text-zinc-400">
                          • {signal.source === "simulated" ? "Simulated" : "Live"} · {formatSignalType(signal.type)} (
                          {Math.round(signal.severity * 100)}%), {formatTimeAgo(signal.timestamp)}
                        </p>
                      ))}
                    </>
                  )}
                </div>
              </section>

              <CivilianActionCard />

              {mode === "analyst" && cluster ? (
                <section className="rounded-xl border border-white/10 bg-black/28 p-3">
                  <h3 className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-300">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-300" />
                    Source Cluster Drill-down
                  </h3>
                  <div className="space-y-1">
                    {cluster.alerts.slice(0, 8).map((alert) => (
                      <div key={alert.id} className="rounded-lg border border-white/10 bg-black/20 p-2">
                        <p className="text-xs text-zinc-200">{alert.message}</p>
                        <p className="text-[11px] text-zinc-500">
                          {alert.sourceLabel} · {Math.round(alert.severity * 100)}% · {formatTimeAgo(alert.timestamp)}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </aside>
  );
}

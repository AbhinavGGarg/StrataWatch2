"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { simulateCascade, getNetworkTemplate } from "@/lib/cascade-engine";
import { REGION_CATALOG, REGION_LOOKUP } from "@/lib/region-catalog";
import { buildEventClusters, clusterForRegion } from "@/lib/risk/clustering";
import { confidenceLabelFromScore } from "@/lib/risk/confidence";
import { computeRiskFactors, computeSpilloverPressure } from "@/lib/risk/explainability";
import { formatSignalType, generateSignalBurst, signalToActivityText } from "@/lib/signal-generator";
import {
  appendRegionEvent,
  buildRiskEscalationEvents,
  createInitialRegionState,
  recalculateRisk,
} from "@/lib/risk-engine";
import type { ActivityEvent, CascadeResult, RegionMapInsight, RegionState, Signal } from "@/lib/types";

const ACTIVE_SIGNAL_WINDOW_MS = 1000 * 60 * 60 * 6;
export type DataMode = "live" | "simulated";

const asTimestamp = (isoString: string): number => new Date(isoString).getTime();

const nowIso = (): string => new Date().toISOString();

const makeActivity = (
  message: string,
  level: ActivityEvent["level"],
  regionId?: string,
): ActivityEvent => ({
  id: `${Date.now()}-${Math.random().toString(16).slice(2, 7)}`,
  timestamp: nowIso(),
  level,
  message,
  regionId,
});

const sanitizeSignals = (signals: Signal[]): Signal[] => {
  const threshold = Date.now() - ACTIVE_SIGNAL_WINDOW_MS;
  const deduped = new Map<string, Signal>();

  for (const signal of signals) {
    if (asTimestamp(signal.timestamp) < threshold) {
      continue;
    }

    deduped.set(signal.id, signal);
  }

  return [...deduped.values()].sort(
    (left, right) => asTimestamp(right.timestamp) - asTimestamp(left.timestamp),
  );
};

export const useStratawatch = (dataMode: DataMode = "live") => {
  const [regions, setRegions] = useState<RegionState[]>(() => createInitialRegionState());
  const [signals, setSignals] = useState<Signal[]>([]);
  const [activityFeed, setActivityFeed] = useState<ActivityEvent[]>([]);
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(null);
  const [cascadesByRegion, setCascadesByRegion] = useState<Record<string, CascadeResult>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(nowIso());

  const regionsRef = useRef(regions);
  const signalsRef = useRef(signals);

  useEffect(() => {
    regionsRef.current = regions;
  }, [regions]);

  useEffect(() => {
    signalsRef.current = signals;
  }, [signals]);

  const ingestSignalBurst = useCallback((incomingSignals: Signal[]) => {
    const mergedSignals = sanitizeSignals([...signalsRef.current, ...incomingSignals]);
    signalsRef.current = mergedSignals;
    setSignals(mergedSignals);

    let nextRegions = recalculateRisk(regionsRef.current, mergedSignals, new Date());

    for (const signal of incomingSignals) {
      const regionName = REGION_LOOKUP.get(signal.regionId)?.name ?? "Unknown region";
      const eventText = signalToActivityText(signal, regionName);
      nextRegions = appendRegionEvent(nextRegions, signal.regionId, eventText);
    }

    const escalations = buildRiskEscalationEvents(regionsRef.current, nextRegions);

    regionsRef.current = nextRegions;
    setRegions(nextRegions);
    const highestRiskRegionId =
      [...nextRegions].sort((left, right) => right.risk - left.risk)[0]?.id ?? null;
    setSelectedRegionId((previous) => previous ?? highestRiskRegionId);

    const signalEvents = incomingSignals.map((signal) => {
      const regionName = REGION_LOOKUP.get(signal.regionId)?.name ?? "Unknown region";
      return makeActivity(signalToActivityText(signal, regionName), signal.severity > 0.78 ? "warning" : "info", signal.regionId);
    });

    const escalationEvents = escalations.map((escalation) =>
      makeActivity(escalation.message, escalation.level, escalation.regionId),
    );

    setActivityFeed((previous) => [...escalationEvents, ...signalEvents, ...previous].slice(0, 40));
    setLastUpdated(nowIso());

  }, []);

  useEffect(() => {
    let cancelled = false;

    const fetchBurst = async () => {
      try {
        const response = await fetch(`/api/signal-burst?count=5&mode=${dataMode}`, { cache: "no-store" });
        if (!response.ok) {
          throw new Error(`Failed to fetch burst (${response.status})`);
        }

        const payload = (await response.json()) as { signals: Signal[] };
        if (!cancelled) {
          ingestSignalBurst(payload.signals);
        }
      } catch {
        if (!cancelled) {
          if (dataMode === "simulated") {
            const fallbackSignals = generateSignalBurst(REGION_CATALOG.map((region) => region.id), 5);
            ingestSignalBurst(fallbackSignals);
          }
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void fetchBurst();
    const intervalId = window.setInterval(fetchBurst, 5500);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [dataMode, ingestSignalBurst]);

  const selectedRegion = useMemo(
    () => regions.find((region) => region.id === selectedRegionId) ?? null,
    [regions, selectedRegionId],
  );

  const selectedRegionSignals = useMemo(
    () =>
      signals
        .filter((signal) => signal.regionId === selectedRegionId)
        .sort((left, right) => new Date(right.timestamp).getTime() - new Date(left.timestamp).getTime())
        .slice(0, 8),
    [signals, selectedRegionId],
  );

  const eventClusters = useMemo(() => buildEventClusters(signals, regions), [signals, regions]);

  const selectedCluster = useMemo(
    () => clusterForRegion(eventClusters, selectedRegionId),
    [eventClusters, selectedRegionId],
  );

  const regionInsights = useMemo(() => {
    const insightMap: Record<string, RegionMapInsight> = {};

    for (const region of regions) {
      const cluster = eventClusters.find((entry) => entry.regionId === region.id) ?? null;
      const riskHistory = region.riskHistory;
      const recentRisk = riskHistory[riskHistory.length - 1]?.risk ?? region.risk;
      const previousRisk = riskHistory[riskHistory.length - 2]?.risk ?? recentRisk;
      const inferredTrend =
        recentRisk > previousRisk + 0.03
          ? "rising"
          : recentRisk < previousRisk - 0.03
            ? "cooling"
            : "stable";

      const confidenceScore = cluster?.confidence.score ?? Math.min(0.52, 0.22 + region.risk * 0.46);

      insightMap[region.id] = {
        regionId: region.id,
        riskScore: cluster?.riskScore ?? region.risk,
        confidenceScore,
        confidenceLabel: confidenceLabelFromScore(confidenceScore),
        trend: cluster?.trend ?? inferredTrend,
        spilloverPressure: cluster?.spilloverPressure ?? computeSpilloverPressure(region, regions),
        topDriver: cluster?.topDriver ?? (region.drivers[0] ? formatSignalType(region.drivers[0]) : "Mixed signals"),
        lastUpdated: cluster?.lastUpdated ?? lastUpdated,
        relatedClusterId: cluster?.id ?? null,
      };
    }

    return insightMap;
  }, [eventClusters, lastUpdated, regions]);

  const selectedRegionConfidence = useMemo(
    () => (selectedCluster ? selectedCluster.confidence : null),
    [selectedCluster],
  );

  const selectedRegionRiskFactors = useMemo(() => {
    if (!selectedRegion) {
      return [];
    }

    return computeRiskFactors(selectedRegion, selectedCluster, selectedRegionConfidence, regions);
  }, [regions, selectedCluster, selectedRegion, selectedRegionConfidence]);

  const stats = useMemo(() => {
    const activeSignals = signals.filter(
      (signal) => Date.now() - new Date(signal.timestamp).getTime() < ACTIVE_SIGNAL_WINDOW_MS,
    ).length;
    const highRiskZones = regions.filter((region) => region.risk >= 0.62).length;

    return {
      activeSignals,
      activeClusters: eventClusters.length,
      highRiskZones,
      systemsMonitored: regions.length,
    };
  }, [eventClusters.length, regions, signals]);

  const triggerDisruption = () => {
    if (!selectedRegion) {
      return;
    }

    const cascade = simulateCascade(selectedRegion.id, selectedRegion.risk);
    setCascadesByRegion((previous) => ({ ...previous, [selectedRegion.id]: cascade }));

    const failedCount = cascade.snapshots[cascade.snapshots.length - 1]?.failedCount ?? 0;
    setActivityFeed((previous) =>
      [
        makeActivity(
          `Cascade simulation triggered in ${selectedRegion.name}: ${failedCount} systems failed by minute 30`,
          failedCount > 6 ? "critical" : "warning",
          selectedRegion.id,
        ),
        ...previous,
      ].slice(0, 40),
    );
  };

  const cascadeResult = selectedRegionId ? cascadesByRegion[selectedRegionId] ?? null : null;

  return {
    regions,
    signals,
    selectedRegion,
    selectedRegionSignals,
    selectedRegionId,
    setSelectedRegionId,
    stats,
    isLoading,
    activityFeed,
    eventClusters,
    selectedCluster,
    selectedRegionConfidence,
    selectedRegionRiskFactors,
    regionInsights,
    triggerDisruption,
    cascadeResult,
    lastUpdated,
    networkTemplate: getNetworkTemplate(),
    formatSignalType,
    dataMode,
  };
};

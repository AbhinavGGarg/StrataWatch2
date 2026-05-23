import type { Alert, ConfidenceBreakdown, EventCluster, RegionState, RiskFactor, SignalType } from "@/lib/types";

const clamp = (value: number, min = 0, max = 1): number => Math.max(min, Math.min(max, value));

const signalTypeLabel = (type: SignalType): string => type.replaceAll("_", " ");

const countByType = (alerts: Alert[]): Map<SignalType, number> => {
  const counts = new Map<SignalType, number>();
  for (const alert of alerts) {
    const key = alert.eventCategory;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
};

const weightedAverageAgeHours = (alerts: Alert[]): number => {
  if (alerts.length === 0) return 24;
  const now = Date.now();
  const weighted = alerts.reduce((sum, alert) => {
    const ageHours = Math.max(0, (now - new Date(alert.timestamp).getTime()) / (1000 * 60 * 60));
    return sum + ageHours;
  }, 0);
  return weighted / alerts.length;
};

const velocityScore = (alerts: Alert[]): number => {
  if (alerts.length === 0) return 0;
  const now = Date.now();
  const lastHour = alerts.filter(
    (alert) => now - new Date(alert.timestamp).getTime() <= 1000 * 60 * 60,
  ).length;
  const priorWindow = alerts.filter((alert) => {
    const age = now - new Date(alert.timestamp).getTime();
    return age > 1000 * 60 * 60 && age <= 1000 * 60 * 60 * 6;
  }).length;

  const momentum = lastHour / Math.max(1, priorWindow / 5);
  return clamp(momentum / 2.3);
};

export const computeSpilloverPressure = (
  region: RegionState,
  allRegions: RegionState[],
): number => {
  if (region.neighbors.length === 0) {
    return clamp(region.risk * 0.65);
  }

  const lookup = new Map(allRegions.map((entry) => [entry.id, entry]));
  const neighborRisk = region.neighbors.reduce((sum, neighborId) => {
    return sum + (lookup.get(neighborId)?.risk ?? region.risk);
  }, 0) / region.neighbors.length;

  return clamp(region.risk * 0.55 + neighborRisk * 0.45);
};

export const computeRiskFactors = (
  region: RegionState,
  cluster: EventCluster | null,
  confidence: ConfidenceBreakdown | null,
  allRegions: RegionState[],
): RiskFactor[] => {
  const alerts = cluster?.alerts ?? [];
  const counts = countByType(alerts);
  const totalAlerts = Math.max(1, alerts.length);
  const spillover = computeSpilloverPressure(region, allRegions);
  const newsShare = (counts.get("news_sentiment_spike") ?? 0) / totalAlerts;
  const infraShare =
    ((counts.get("infrastructure_disruption") ?? 0) +
      (counts.get("shipping_congestion") ?? 0) +
      (counts.get("extreme_weather") ?? 0)) /
    totalAlerts;

  const recencyAgeHours = weightedAverageAgeHours(alerts);
  const recencyStrength = clamp(1 - recencyAgeHours / 16);
  const confidenceScore = confidence?.score ?? 0;

  const factors: RiskFactor[] = [
    {
      id: "news_sentiment_spike",
      label: "News Sentiment Spike",
      contribution: clamp(newsShare * 0.9),
      evidence:
        newsShare > 0
          ? `${Math.round(newsShare * 100)}% of active reports are sentiment-driven conflict updates.`
          : "No dominant sentiment spike currently driving regional risk.",
    },
    {
      id: "event_velocity",
      label: "Event Velocity",
      contribution: velocityScore(alerts),
      evidence:
        alerts.length > 0
          ? `${alerts.length} reports in the recent window with tempo ${cluster?.trend ?? "stable"}.`
          : "Limited event flow in the current window.",
    },
    {
      id: "spatial_spillover_pressure",
      label: "Spatial Spillover Pressure",
      contribution: spillover,
      evidence: `Neighbor-linked pressure is at ${Math.round(spillover * 100)}%, indicating cross-region exposure risk.`,
    },
    {
      id: "source_diversity",
      label: "Source Diversity",
      contribution: clamp((confidenceScore * 0.75) + 0.1),
      evidence:
        confidence && confidence.components.length > 0
          ? confidence.components.find((component) => component.key === "source_diversity")?.evidence ?? confidence.summary
          : "Source diversity cannot be scored without active cluster reports.",
    },
    {
      id: "recency_decay",
      label: "Recency Decay",
      contribution: recencyStrength,
      evidence:
        alerts.length > 0
          ? `Median report age is ${recencyAgeHours.toFixed(1)}h, so decay-adjusted risk stays ${recencyStrength > 0.55 ? "active" : "muted"}.`
          : "No recent reports available for decay calibration.",
    },
    {
      id: "civilian_disruption",
      label: "Civilian Disruption Indicators",
      contribution: clamp(infraShare * 0.95),
      evidence:
        infraShare > 0
          ? `Disruption-linked signals (${Math.round(infraShare * 100)}%) include ${[...counts.entries()]
              .filter(([key]) => key !== "news_sentiment_spike")
              .sort((left, right) => right[1] - left[1])
              .slice(0, 2)
              .map(([key]) => signalTypeLabel(key))
              .join(" and ")}.`
          : "No strong infrastructure or mobility disruption indicators at this time.",
    },
  ];

  return factors;
};

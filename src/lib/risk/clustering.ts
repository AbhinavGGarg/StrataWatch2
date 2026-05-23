import { REGION_LOOKUP } from "@/lib/region-catalog";
import { computeConfidenceBreakdown } from "@/lib/risk/confidence";
import { computeSpilloverPressure } from "@/lib/risk/explainability";
import type {
  Alert,
  EventCluster,
  RegionState,
  Signal,
  SignalSource,
  SignalType,
  TrendDirection,
} from "@/lib/types";

const CLUSTER_WINDOW_MS = 1000 * 60 * 60 * 6;

const clamp = (value: number, min = 0, max = 1): number => Math.max(min, Math.min(max, value));

const stopWords = new Set([
  "live",
  "risk",
  "conflict",
  "event",
  "civilian",
  "warning",
  "detected",
  "reported",
  "news",
  "google",
  "region",
  "signal",
]);

const sourceLabels: Record<SignalSource, string> = {
  simulated: "Simulated",
  usgs: "USGS",
  eonet: "EONET",
  open_meteo: "Open-Meteo",
  google_news: "Google News",
};

const signalLabels: Record<SignalType, string> = {
  shipping_congestion: "Shipping Congestion",
  extreme_weather: "Extreme Weather",
  news_sentiment_spike: "News Sentiment",
  infrastructure_disruption: "Infrastructure Disruption",
};

const tokenize = (input: string): string[] =>
  input
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 2 && !stopWords.has(token));

const formatRelative = (iso: string): string => {
  const deltaMinutes = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (deltaMinutes < 60) return `${deltaMinutes}m ago`;
  const hours = Math.round(deltaMinutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
};

const signalToAlert = (signal: Signal): Alert => {
  const region = REGION_LOOKUP.get(signal.regionId);
  const baseMessage = signal.details ?? `${signalLabels[signal.type]} activity`;

  return {
    id: signal.id,
    timestamp: signal.timestamp,
    regionId: signal.regionId,
    regionName: region?.name ?? "Unknown Region",
    eventCategory: signal.type,
    source: signal.source,
    sourceLabel: sourceLabels[signal.source],
    severity: signal.severity,
    message: baseMessage,
    details: signal.details,
    keywords: tokenize(baseMessage),
  };
};

const keywordSimilarity = (left: Alert, right: Alert): number => {
  const leftSet = new Set(left.keywords);
  const rightSet = new Set(right.keywords);
  const intersection = [...leftSet].filter((token) => rightSet.has(token)).length;
  const union = new Set([...leftSet, ...rightSet]).size;
  return union === 0 ? 0 : intersection / union;
};

const computeTrend = (alerts: Alert[]): TrendDirection => {
  if (alerts.length <= 1) {
    return "stable";
  }

  const now = Date.now();
  const recent = alerts.filter((alert) => now - new Date(alert.timestamp).getTime() <= 1000 * 60 * 75);
  const earlier = alerts.filter((alert) => {
    const age = now - new Date(alert.timestamp).getTime();
    return age > 1000 * 60 * 75 && age <= CLUSTER_WINDOW_MS;
  });

  const recentDensity = recent.length;
  const earlierDensity = earlier.length / Math.max(1, CLUSTER_WINDOW_MS / (1000 * 60 * 75) - 1);
  const recentSeverity =
    recent.length === 0 ? 0 : recent.reduce((sum, alert) => sum + alert.severity, 0) / recent.length;
  const earlierSeverity =
    earlier.length === 0 ? recentSeverity : earlier.reduce((sum, alert) => sum + alert.severity, 0) / earlier.length;

  if (recentDensity > earlierDensity * 1.2 || recentSeverity > earlierSeverity + 0.08) {
    return "rising";
  }

  if (recentDensity < earlierDensity * 0.75 && recentSeverity < earlierSeverity - 0.05) {
    return "cooling";
  }

  return "stable";
};

const topKeywords = (alerts: Alert[]): string[] => {
  const counts = new Map<string, number>();
  for (const alert of alerts) {
    for (const keyword of alert.keywords) {
      counts.set(keyword, (counts.get(keyword) ?? 0) + 1);
    }
  }

  return [...counts.entries()]
    .sort((left, right) => right[1] - left[1])
    .slice(0, 3)
    .map(([keyword]) => keyword);
};

const trendBadge = (trend: TrendDirection): string => {
  if (trend === "rising") return "RISING";
  if (trend === "cooling") return "COOLING";
  return "STABLE";
};

const clusterTitle = (regionName: string, category: SignalType, keywords: string[]): string => {
  const keywordSuffix = keywords[0] ? ` · ${keywords[0]}` : "";
  return `${regionName} ${signalLabels[category]} Watch${keywordSuffix}`;
};

interface MutableCluster {
  regionId: string;
  eventCategory: SignalType;
  alerts: Alert[];
}

const canJoinCluster = (candidate: Alert, cluster: MutableCluster): boolean => {
  if (candidate.regionId !== cluster.regionId) return false;
  if (candidate.eventCategory !== cluster.eventCategory) return false;

  const latest = cluster.alerts[0];
  const ageGap = Math.abs(new Date(latest.timestamp).getTime() - new Date(candidate.timestamp).getTime());
  if (ageGap > CLUSTER_WINDOW_MS) return false;

  const bestSimilarity = cluster.alerts.reduce((best, alert) => {
    return Math.max(best, keywordSimilarity(candidate, alert));
  }, 0);

  const sourceOverlap = cluster.alerts.some((alert) => alert.source === candidate.source);
  return bestSimilarity >= 0.2 || sourceOverlap;
};

const clusterSortWeight = (cluster: EventCluster): number => {
  const recency = Math.exp(
    -Math.max(0, Date.now() - new Date(cluster.lastUpdated).getTime()) / (1000 * 60 * 60 * 5.5),
  );
  return cluster.riskScore * 0.5 + cluster.confidence.score * 0.3 + recency * 0.2;
};

const sourceKey = (alerts: Alert[]): string => [...new Set(alerts.map((alert) => alert.source))].sort().join("-");

export const buildEventClusters = (
  signals: Signal[],
  regions: RegionState[],
): EventCluster[] => {
  const alerts = signals
    .map(signalToAlert)
    .sort((left, right) => new Date(right.timestamp).getTime() - new Date(left.timestamp).getTime());

  const buckets: MutableCluster[] = [];

  for (const alert of alerts) {
    const matching = buckets.find((cluster) => canJoinCluster(alert, cluster));
    if (matching) {
      matching.alerts.push(alert);
      matching.alerts.sort((left, right) => new Date(right.timestamp).getTime() - new Date(left.timestamp).getTime());
      continue;
    }

    buckets.push({
      regionId: alert.regionId,
      eventCategory: alert.eventCategory,
      alerts: [alert],
    });
  }

  const regionLookup = new Map(regions.map((region) => [region.id, region]));

  return buckets
    .map((bucket) => {
      const region = regionLookup.get(bucket.regionId);
      const sourceCount = new Set(bucket.alerts.map((alert) => alert.source)).size;
      const reportCount = bucket.alerts.length;
      const confidence = computeConfidenceBreakdown(bucket.alerts);
      const trend = computeTrend(bucket.alerts);
      const lastUpdated = bucket.alerts[0]?.timestamp ?? new Date().toISOString();
      const keywords = topKeywords(bucket.alerts);
      const averageSeverity =
        bucket.alerts.reduce((sum, alert) => sum + alert.severity, 0) / Math.max(1, bucket.alerts.length);
      const regionRisk = region?.risk ?? averageSeverity;
      const riskScore = clamp(regionRisk * 0.74 + averageSeverity * 0.26);
      const spilloverPressure = region ? computeSpilloverPressure(region, regions) : clamp(riskScore * 0.72);
      const topDrivers = [...new Set(bucket.alerts.map((alert) => alert.eventCategory))].slice(0, 3);
      const regionName = region?.name ?? bucket.alerts[0]?.regionName ?? "Unknown Region";

      const explanation = `${reportCount} reports across ${sourceCount} sources indicate ${trend} pressure. Top cues: ${
        keywords.length > 0 ? keywords.join(", ") : signalLabels[bucket.eventCategory].toLowerCase()
      }.`;

      return {
        id: `${bucket.regionId}-${bucket.eventCategory}-${sourceKey(bucket.alerts)}-${Math.floor(
          new Date(lastUpdated).getTime() / (1000 * 60 * 90),
        )}`,
        title: clusterTitle(regionName, bucket.eventCategory, keywords),
        regionId: bucket.regionId,
        regionName,
        eventCategory: bucket.eventCategory,
        riskScore,
        confidence,
        trend,
        reportCount,
        sourceCount,
        lastUpdated,
        updatedLabel: formatRelative(lastUpdated),
        spilloverPressure,
        topDrivers,
        topDriver: signalLabels[topDrivers[0] ?? bucket.eventCategory],
        explanation,
        badges: [
          riskScore >= 0.62 ? "WATCH" : "MONITOR",
          trendBadge(trend),
          `${confidence.label.toUpperCase()} CONFIDENCE`,
        ],
        alerts: bucket.alerts,
      } as EventCluster;
    })
    .sort((left, right) => clusterSortWeight(right) - clusterSortWeight(left));
};

export const clusterForRegion = (clusters: EventCluster[], regionId: string | null): EventCluster | null => {
  if (!regionId) return null;
  return clusters.find((cluster) => cluster.regionId === regionId) ?? null;
};

import type { Alert, ConfidenceBreakdown, ConfidenceComponent, ConfidenceLabel } from "@/lib/types";

const clamp = (value: number, min = 0, max = 1): number => Math.max(min, Math.min(max, value));

const stopWords = new Set([
  "the",
  "and",
  "for",
  "that",
  "with",
  "from",
  "into",
  "through",
  "near",
  "risk",
  "live",
  "event",
  "alert",
  "conflict",
  "region",
  "civilian",
  "warning",
]);

const tokenize = (input: string): string[] =>
  input
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 2 && !stopWords.has(token));

const computeSourceDiversity = (alerts: Alert[]): number => {
  if (alerts.length === 0) return 0;

  const counts = new Map<string, number>();
  for (const alert of alerts) {
    counts.set(alert.source, (counts.get(alert.source) ?? 0) + 1);
  }

  const total = alerts.length;
  const entropy = [...counts.values()].reduce((sum, count) => {
    const probability = count / total;
    return sum - probability * Math.log2(probability);
  }, 0);

  const maxEntropy = Math.log2(Math.max(2, counts.size));
  return maxEntropy === 0 ? 0 : clamp(entropy / maxEntropy);
};

const averageKeywordOverlap = (alerts: Alert[]): number => {
  if (alerts.length <= 1) return alerts.length === 1 ? 0.78 : 0;

  const keyed = alerts.map((alert) => {
    const keywords = alert.keywords.length > 0 ? alert.keywords : tokenize(alert.message);
    return new Set(keywords);
  });

  let comparisons = 0;
  let overlap = 0;

  for (let index = 0; index < keyed.length; index += 1) {
    for (let inner = index + 1; inner < keyed.length; inner += 1) {
      const left = keyed[index];
      const right = keyed[inner];
      const intersection = [...left].filter((token) => right.has(token)).length;
      const union = new Set([...left, ...right]).size;

      overlap += union === 0 ? 0 : intersection / union;
      comparisons += 1;
    }
  }

  return comparisons === 0 ? 0 : clamp(overlap / comparisons);
};

const confidenceLabel = (score: number): ConfidenceLabel => {
  if (score < 0.35) return "Low";
  if (score < 0.58) return "Medium";
  if (score < 0.78) return "Medium-high";
  return "High";
};

const componentTemplate = (
  key: ConfidenceComponent["key"],
  label: string,
  score: number,
  weight: number,
  evidence: string,
): ConfidenceComponent => ({
  key,
  label,
  score,
  weight,
  contribution: score * weight,
  evidence,
});

export const computeConfidenceBreakdown = (alerts: Alert[]): ConfidenceBreakdown => {
  if (alerts.length === 0) {
    return {
      score: 0,
      label: "Low",
      components: [],
      summary: "No active corroborating reports available in the current window.",
    };
  }

  const now = Date.now();
  const uniqueSources = new Set(alerts.map((alert) => alert.source)).size;
  const reportCount = alerts.length;
  const uniqueSourceScore = clamp(uniqueSources / 6);
  const reportCountScore = clamp(reportCount / 14);

  const recencyScore = clamp(
    alerts.reduce((sum, alert) => {
      const ageMinutes = Math.max(0, (now - new Date(alert.timestamp).getTime()) / 60000);
      const decay = Math.exp(-ageMinutes / 180);
      return sum + decay;
    }, 0) / alerts.length,
  );

  const diversityScore = computeSourceDiversity(alerts);
  const agreementScore = clamp(
    averageKeywordOverlap(alerts) * 0.55 +
      (1 - Math.min(0.45, Math.sqrt(
        alerts.reduce((sum, alert) => sum + Math.pow(alert.severity - alerts.reduce((s, a) => s + a.severity, 0) / alerts.length, 2), 0) / alerts.length,
      ) / 0.45)) * 0.45,
  );

  const qualitySignals = alerts.filter((alert) => {
    const hasDetail = Boolean(alert.details && alert.details.length > 10);
    const hasKeyword = alert.keywords.length >= 2;
    const hasValidSeverity = alert.severity >= 0 && alert.severity <= 1;
    return hasDetail && hasKeyword && hasValidSeverity;
  }).length;
  const qualityScore = clamp(qualitySignals / reportCount);

  const components = [
    componentTemplate(
      "unique_source_count",
      "Unique source count",
      uniqueSourceScore,
      0.24,
      `${uniqueSources} distinct reporting sources contribute to this cluster.`,
    ),
    componentTemplate(
      "report_count",
      "Report count",
      reportCountScore,
      0.16,
      `${reportCount} corroborating reports are active in the aggregation window.`,
    ),
    componentTemplate(
      "recency",
      "Recency",
      recencyScore,
      0.2,
      "Most reports are recent, so stale-signal decay is limited.",
    ),
    componentTemplate(
      "source_diversity",
      "Source diversity",
      diversityScore,
      0.14,
      "Coverage comes from multiple source classes instead of a single stream.",
    ),
    componentTemplate(
      "agreement",
      "Cross-alert agreement",
      agreementScore,
      0.16,
      "Severity and keyword similarity indicate internal agreement among alerts.",
    ),
    componentTemplate(
      "data_quality",
      "Data quality",
      qualityScore,
      0.1,
      "Metadata completeness and descriptive detail raise signal reliability.",
    ),
  ];

  const score = clamp(components.reduce((sum, item) => sum + item.contribution, 0));

  return {
    score,
    label: confidenceLabel(score),
    components,
    summary:
      score >= 0.78
        ? "High reliability: multi-source and high-agreement reporting in a recent window."
        : score >= 0.58
          ? "Good reliability: corroborated signals with moderate diversity and recency."
          : score >= 0.35
            ? "Moderate reliability: useful directional signal, but limited corroboration."
            : "Low reliability: sparse or weakly corroborated reports in current data.",
  };
};

export const confidenceLabelFromScore = confidenceLabel;

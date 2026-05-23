import type { EventCluster, SimulationInput } from "@/lib/types";

const clamp = (value: number, min = 0, max = 1): number => Math.max(min, Math.min(max, value));

const toCsv = (values: string[]): string => values.join(",");
const fromCsv = (value: string | null): string[] =>
  value
    ? value
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean)
    : [];

export const toSimulationInput = (cluster: EventCluster): SimulationInput => ({
  clusterId: cluster.id,
  clusterTitle: cluster.title,
  regionId: cluster.regionId,
  regionName: cluster.regionName,
  riskScore: clamp(cluster.riskScore),
  confidenceScore: clamp(cluster.confidence.score),
  topDrivers: cluster.topDrivers,
  spilloverPressure: clamp(cluster.spilloverPressure),
  eventCategory: cluster.eventCategory,
  trend: cluster.trend,
  lastUpdated: cluster.lastUpdated,
});

export const serializeSimulationInput = (input: SimulationInput): string => {
  const params = new URLSearchParams();
  params.set("sandbox", "1");
  params.set("clusterId", input.clusterId);
  params.set("clusterTitle", input.clusterTitle);
  params.set("regionId", input.regionId);
  params.set("regionName", input.regionName);
  params.set("risk", input.riskScore.toFixed(4));
  params.set("confidence", input.confidenceScore.toFixed(4));
  params.set("drivers", toCsv(input.topDrivers));
  params.set("spillover", input.spilloverPressure.toFixed(4));
  params.set("eventCategory", input.eventCategory);
  params.set("trend", input.trend);
  params.set("updated", input.lastUpdated);
  return params.toString();
};

export const parseSimulationInput = (
  params: Pick<URLSearchParams, "get">,
): SimulationInput | null => {
  const clusterId = params.get("clusterId");
  const regionId = params.get("regionId");
  const regionName = params.get("regionName");

  if (!clusterId || !regionId || !regionName) {
    return null;
  }

  const risk = Number(params.get("risk") ?? "0");
  const confidence = Number(params.get("confidence") ?? "0");
  const spillover = Number(params.get("spillover") ?? "0");
  const eventCategory = params.get("eventCategory");
  const trend = params.get("trend");

  if (!eventCategory || !trend) {
    return null;
  }

  return {
    clusterId,
    clusterTitle: params.get("clusterTitle") ?? "Live cluster scenario",
    regionId,
    regionName,
    riskScore: Number.isFinite(risk) ? clamp(risk) : 0,
    confidenceScore: Number.isFinite(confidence) ? clamp(confidence) : 0,
    topDrivers: fromCsv(params.get("drivers")),
    spilloverPressure: Number.isFinite(spillover) ? clamp(spillover) : 0,
    eventCategory,
    trend: trend === "rising" || trend === "cooling" ? trend : "stable",
    lastUpdated: params.get("updated") ?? new Date().toISOString(),
  };
};

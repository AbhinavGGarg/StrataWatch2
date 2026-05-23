export type SignalType =
  | "shipping_congestion"
  | "extreme_weather"
  | "news_sentiment_spike"
  | "infrastructure_disruption";

export type SignalSource = "simulated" | "usgs" | "eonet" | "open_meteo" | "google_news";
export type IntelligenceMode = "civilian" | "analyst";
export type ConfidenceLabel = "Low" | "Medium" | "Medium-high" | "High";
export type TrendDirection = "rising" | "stable" | "cooling";

export type RiskBand = "low" | "medium" | "high" | "critical";

export type NodeStatus = "healthy" | "stressed" | "failed";

export interface Signal {
  id: string;
  type: SignalType;
  source: SignalSource;
  severity: number;
  timestamp: string;
  location: [number, number];
  regionId: string;
  details?: string;
}

export interface RegionSeed {
  id: string;
  name: string;
  center: [number, number];
  hexId: string;
  neighbors: string[];
}

export interface RiskHistoryPoint {
  timestamp: string;
  risk: number;
}

export interface RegionState extends RegionSeed {
  risk: number;
  riskBand: RiskBand;
  drivers: SignalType[];
  recentEvents: string[];
  riskHistory: RiskHistoryPoint[];
}

export interface ActivityEvent {
  id: string;
  timestamp: string;
  level: "info" | "warning" | "critical";
  message: string;
  regionId?: string;
}

export interface Alert {
  id: string;
  timestamp: string;
  regionId: string;
  regionName: string;
  eventCategory: SignalType;
  source: SignalSource;
  sourceLabel: string;
  severity: number;
  message: string;
  details?: string;
  keywords: string[];
}

export interface ConfidenceComponent {
  key:
    | "unique_source_count"
    | "report_count"
    | "recency"
    | "source_diversity"
    | "agreement"
    | "data_quality";
  label: string;
  score: number;
  weight: number;
  contribution: number;
  evidence: string;
}

export interface ConfidenceBreakdown {
  score: number;
  label: ConfidenceLabel;
  components: ConfidenceComponent[];
  summary: string;
}

export interface EventCluster {
  id: string;
  title: string;
  regionId: string;
  regionName: string;
  eventCategory: SignalType;
  riskScore: number;
  confidence: ConfidenceBreakdown;
  trend: TrendDirection;
  reportCount: number;
  sourceCount: number;
  lastUpdated: string;
  updatedLabel: string;
  spilloverPressure: number;
  topDrivers: SignalType[];
  topDriver: string;
  explanation: string;
  badges: string[];
  alerts: Alert[];
}

export interface RiskFactor {
  id:
    | "news_sentiment_spike"
    | "event_velocity"
    | "spatial_spillover_pressure"
    | "source_diversity"
    | "recency_decay"
    | "civilian_disruption";
  label: string;
  contribution: number;
  evidence: string;
}

export interface SimulationInput {
  clusterId: string;
  clusterTitle: string;
  regionId: string;
  regionName: string;
  riskScore: number;
  confidenceScore: number;
  topDrivers: string[];
  spilloverPressure: number;
  eventCategory: string;
  trend: TrendDirection;
  lastUpdated: string;
}

export interface RegionMapInsight {
  regionId: string;
  riskScore: number;
  confidenceScore: number;
  confidenceLabel: ConfidenceLabel;
  trend: TrendDirection;
  spilloverPressure: number;
  topDriver: string;
  lastUpdated: string;
  relatedClusterId: string | null;
}

export interface SystemNode {
  id: string;
  label: string;
  type: "port" | "power" | "hospital" | "transport" | "data";
  criticality: number;
}

export interface SystemLink {
  source: string;
  target: string;
  weight: number;
}

export interface CascadeSnapshot {
  minute: 0 | 5 | 15 | 30;
  nodeStatus: Record<string, NodeStatus>;
  failedCount: number;
  stressedCount: number;
}

export interface CascadeResult {
  regionId: string;
  startedAt: string;
  triggerNodes: string[];
  snapshots: CascadeSnapshot[];
  failedNodes: string[];
}

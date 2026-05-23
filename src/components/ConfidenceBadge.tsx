import { ShieldCheck } from "lucide-react";
import type { ConfidenceLabel } from "@/lib/types";

interface ConfidenceBadgeProps {
  label: ConfidenceLabel;
  score?: number;
}

const labelStyles: Record<ConfidenceLabel, string> = {
  Low: "border-red-400/35 bg-red-500/10 text-red-200",
  Medium: "border-amber-400/35 bg-amber-500/10 text-amber-200",
  "Medium-high": "border-orange-400/35 bg-orange-500/12 text-orange-100",
  High: "border-emerald-400/35 bg-emerald-500/12 text-emerald-100",
};

export function ConfidenceBadge({ label, score }: ConfidenceBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${labelStyles[label]}`}
      title={typeof score === "number" ? `Confidence ${Math.round(score * 100)}%` : "Confidence"}
    >
      <ShieldCheck className="h-3 w-3" />
      {label} confidence
    </span>
  );
}

"use client";

import { motion } from "framer-motion";
import { Layers3 } from "lucide-react";
import { EventClusterCard } from "@/components/EventClusterCard";
import type { EventCluster, IntelligenceMode } from "@/lib/types";

interface ActivityFeedProps {
  clusters: EventCluster[];
  mode: IntelligenceMode;
  onSelectRegion?: (regionId: string) => void;
}

export function ActivityFeed({ clusters, mode, onSelectRegion }: ActivityFeedProps) {
  return (
    <div className="rounded-2xl border border-white/10 bg-zinc-900/80 p-4 shadow-xl shadow-black/30 backdrop-blur">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-100">
          <Layers3 className="h-4 w-4 text-cyan-300" />
          Active Event Clusters
        </h3>
        <span className="rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-cyan-200">
          Deduped
        </span>
      </div>

      <div className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
        {clusters.length === 0 ? (
          <p className="text-xs text-zinc-500">Awaiting corroborated signal clusters...</p>
        ) : (
          clusters.map((cluster, index) => (
            <motion.div
              key={cluster.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(index * 0.03, 0.2), duration: 0.28 }}
            >
              <EventClusterCard cluster={cluster} mode={mode} onSelectRegion={onSelectRegion} />
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
}

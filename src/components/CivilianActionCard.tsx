export function CivilianActionCard() {
  return (
    <section className="rounded-xl border border-white/10 bg-black/28 p-3">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-300">Civilian Action Card</h3>
      <div className="grid gap-2 sm:grid-cols-3">
        <div className="rounded-lg border border-emerald-400/25 bg-emerald-500/8 p-2">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-200">Before</p>
          <p className="text-xs text-zinc-300">• Check official local advisories.</p>
          <p className="text-xs text-zinc-300">• Save emergency contacts and backup routes.</p>
          <p className="text-xs text-zinc-300">• Verify information across multiple sources.</p>
        </div>

        <div className="rounded-lg border border-amber-400/25 bg-amber-500/8 p-2">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-amber-200">During</p>
          <p className="text-xs text-zinc-300">• Avoid unnecessary movement through affected areas.</p>
          <p className="text-xs text-zinc-300">• Keep communication open with trusted contacts.</p>
          <p className="text-xs text-zinc-300">• Watch for service, road, or communication disruptions.</p>
        </div>

        <div className="rounded-lg border border-cyan-400/25 bg-cyan-500/8 p-2">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-cyan-200">After</p>
          <p className="text-xs text-zinc-300">• Recheck route and service status.</p>
          <p className="text-xs text-zinc-300">• Share only verified information.</p>
          <p className="text-xs text-zinc-300">• Continue monitoring if the trend is still rising.</p>
        </div>
      </div>

      <p className="mt-2 text-[11px] text-zinc-500">
        StrataWatch is an awareness and simulation tool. It does not replace official emergency guidance.
      </p>
    </section>
  );
}

import type { IntelligenceMode } from "@/lib/types";

interface ModeToggleProps {
  mode: IntelligenceMode;
  onChange: (mode: IntelligenceMode) => void;
}

const options: Array<{ key: IntelligenceMode; label: string }> = [
  { key: "civilian", label: "Civilian Mode" },
  { key: "analyst", label: "Analyst Mode" },
];

export function ModeToggle({ mode, onChange }: ModeToggleProps) {
  return (
    <div className="inline-flex rounded-lg border border-white/10 bg-black/35 p-0.5">
      {options.map((option) => {
        const active = option.key === mode;
        return (
          <button
            key={option.key}
            type="button"
            onClick={() => onChange(option.key)}
            className={`rounded-md px-2.5 py-1 text-[11px] transition ${
              active
                ? "border border-cyan-400/35 bg-cyan-500/15 text-cyan-100"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

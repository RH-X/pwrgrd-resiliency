import { useMemo, useState } from "react";

/* ----------------------------------------------------------------
   Fallback demo data (used when no `data` prop is passed)
---------------------------------------------------------------- */
function buildDemoData(days = 14) {
  const today = new Date();
  today.setHours(12, 0, 0, 0);

  // Nodes and baselines (tiny synthetic demo)
  const nodes = [
    { id: "N1", name: "Base Alpha" },
    { id: "N2", name: "Base Bravo" },
    { id: "N3", name: "Base Charlie" },
  ];

  const baselines = [
    { nodeId: "N1", criticalOutageCount: 3 },
    { nodeId: "N2", criticalOutageCount: 2 },
    { nodeId: "N3", criticalOutageCount: 2 },
  ];

  // Calendar (YYYY-MM-DD for next `days`)
  const calendar = Array.from({ length: days }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    return d.toISOString().slice(0, 10);
  });

  // Simple pseudo-random generator
  const rand = (seed) => {
    let s = seed >>> 0;
    return () => {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      return ((s >>> 0) % 1000) / 1000;
    };
  };

  // Day summaries: for each node/day make a synthetic “today” count from baseline
  const r = rand(42);
  const daysums = [];
  for (const node of nodes) {
    const base = baselines.find((b) => b.nodeId === node.id)?.criticalOutageCount ?? 2;
    for (const dateISO of calendar) {
      // randomly reduce by 0 or 1 to simulate “better than baseline”
      const reduction = r() < 0.45 ? 1 : 0;
      const criticalOutageCount = Math.max(1, base - reduction);
      daysums.push({ nodeId: node.id, dateISO, criticalOutageCount });
    }
  }

  return { nodes, baselines, calendar, daysums };
}

/* ----------------------------------------------------------------
   Helpers & UI atoms
---------------------------------------------------------------- */
const SG_DISCLAIMER =
  "Prototype — defense visualization only — synthetic data — no operational guidance";

function sgRiskStatus(baseline, today) {
  if (today >= baseline) return "green";
  if (today >= Math.ceil(0.5 * baseline)) return "yellow";
  return "red";
}

function Chip({ label, tone }) {
  const classes = {
    green: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
    yellow: "bg-amber-500/20 text-amber-300 border-amber-500/40",
    red: "bg-rose-500/20 text-rose-300 border-rose-500/40",
    muted: "bg-white/5 text-white/60 border-white/10",
  };
  return (
    <span className={`px-2 py-0.5 rounded border text-xs ${classes[tone] || classes.muted}`}>
      {label}
    </span>
  );
}

function Btn({ children, onClick, active, small }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-lg border border-white/15 ${
        active ? "bg-white/15" : "bg-white/10 hover:bg-white/15"
      } ${small ? "px-2 py-1 text-xs" : "px-3 py-2 text-sm"}`}
    >
      {children}
    </button>
  );
}

/* ----------------------------------------------------------------
   Grid view
---------------------------------------------------------------- */
function OpsGridTable({ calendar, selectedDate, nodes, daysums, baselines }) {
  // quick map for baseline lookup
  const baselineMap = useMemo(() => {
    const m = new Map();
    baselines.forEach((b) => m.set(b.nodeId, b.criticalOutageCount));
    return m;
  }, [baselines]);

  return (
    <div className="w-full overflow-x-auto">
      <div className="min-w-[720px]">
        {/* Header row (dates) */}
        <div className="grid grid-cols-[160px_repeat(var(--cols),1fr)] gap-px"
             style={{ ["--cols"]: calendar.length }}>
          <div className="py-2 px-2 text-xs text-white/60 bg-white/5 border border-white/10">
            Node / Date
          </div>
          {calendar.map((date) => (
            <div
              key={date}
              className={`py-2 text-[10px] text-center bg-white/5 border border-white/10 ${
                selectedDate === date ? "text-white" : "text-white/50"
              }`}
            >
              {date.slice(5)}
            </div>
          ))}
        </div>

        {/* Rows */}
        {nodes.map((node) => {
          const baseline = baselineMap.get(node.id) ?? 2;
          return (
            <div
              key={node.id}
              className="grid grid-cols-[160px_repeat(var(--cols),1fr)] gap-px"
              style={{ ["--cols"]: calendar.length }}
            >
              <div className="py-2 px-2 text-xs bg-white/5 border border-white/10 text-white/80">
                {node.name}
              </div>
              {calendar.map((date) => {
                const d = daysums.find(
                  (x) => x.nodeId === node.id && x.dateISO === date
                );
                const status = d ? sgRiskStatus(baseline, d.criticalOutageCount) : "muted";
                const swatch =
                  status === "red"
                    ? "bg-rose-500/40"
                    : status === "yellow"
                    ? "bg-amber-500/40"
                    : status === "green"
                    ? "bg-emerald-500/40"
                    : "bg-white/5";
                return (
                  <div
                    key={date}
                    className={`aspect-square w-full border border-white/10 ${swatch}`}
                    title={
                      d
                        ? `Baseline ${baseline} → Today ${d.criticalOutageCount} (${status})`
                        : "No data"
                    }
                  />
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------
   Main page (now SAFE even without a data prop)
---------------------------------------------------------------- */
export default function OpsGridPage({ data }) {
  // If no data prop is passed, use a synthetic demo dataset
  const safeData = useMemo(() => data ?? buildDemoData(14), [data]);

  const [selectedDate, setSelectedDate] = useState(safeData.calendar[0]);

  const nodes = useMemo(
    () => [...safeData.nodes].sort((a, b) => a.name.localeCompare(b.name)),
    [safeData.nodes]
  );

  return (
    <main className="p-6 space-y-4 bg-black text-white min-h-screen">
      <div className="text-white/60 text-xs font-mono uppercase tracking-wide">
        {SG_DISCLAIMER}
      </div>

      {/* Date chips */}
      <div className="flex flex-wrap gap-2">
        {safeData.calendar.map((date) => (
          <Btn
            key={date}
            onClick={() => setSelectedDate(date)}
            active={selectedDate === date}
            small
          >
            {date.slice(5)}
          </Btn>
        ))}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-2">
        <Chip label="Green = Normal" tone="green" />
        <Chip label="≥ 50% Risk" tone="yellow" />
        <Chip label="≥ 100% Risk" tone="red" />
      </div>

      {/* Grid */}
      <OpsGridTable
        calendar={safeData.calendar}
        selectedDate={selectedDate}
        nodes={nodes}
        daysums={safeData.daysums}
        baselines={safeData.baselines}
      />
    </main>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";

const SG_DISCLAIMER = "Prototype — defense visualization only — synthetic data — no operational guidance";

function sgRiskStatus(baseline, today) {
  if (today >= baseline) return "green";
  if (today >= Math.ceil(0.5 * baseline)) return "yellow";
  return "red";
}

function sgBuildCalendar(startDate, days) {
  const calendar = [];
  const start = new Date(startDate);
  for (let i = 0; i < days; i++) {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    calendar.push(date.toISOString().split("T")[0]);
  }
  return calendar;
}

function SG_Chip({ label, tone }) {
  const toneClasses = {
    green: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
    yellow: "bg-amber-500/20 text-amber-300 border-amber-500/40",
    red: "bg-rose-500/20 text-rose-300 border-rose-500/40",
    muted: "bg-white/5 text-white/50 border-white/10",
  };
  return (
    <div className={`px-2 py-1 border text-xs rounded-md font-mono ${toneClasses[tone] || toneClasses.muted}`}>
      {label}
    </div>
  );
}

function SG_Btn({ children, onClick, active, small }) {
  return (
    <button onClick={onClick} className={`rounded-lg border border-white/15 ${active ? "bg-white/15" : "bg-white/10 hover:bg-white/15"} ${small ? "px-2 py-1 text-xs" : "px-3 py-2 text-sm"}`}>
      {children}
    </button>
  );
}

function SG_OpsGrid({ calendar, selectedDate, nodes, daysums, baselines }) {
  return (
    <div className="w-full overflow-x-auto">
      <div className="min-w-[800px] grid grid-cols-[140px_repeat(auto-fill,minmax(40px,1fr))]">
        <div className="text-xs text-white/50 border-b border-white/10 py-1" />
        {calendar.map((date) => (
          <div key={date} className={`text-[10px] text-center px-1 py-1 border-b border-white/10 ${selectedDate === date ? "text-white" : "text-white/30"}`}>
            {date.slice(5)}
          </div>
        ))}
        {nodes.map((node) => {
          const baseline = baselines[node.id]?.criticalOutageCount || 0;
          return (
            <>
              <div className="text-xs text-white/50 border-b border-white/5 font-mono px-2 py-1">
                {node.name}
              </div>
              {calendar.map((date) => {
                const daysum = daysums.find((d) => d.nodeId === node.id && d.dateISO === date);
                const status = daysum ? sgRiskStatus(baseline, daysum.criticalOutageCount) : "muted";
                return (
                  <div
                    key={date}
                    className={`aspect-square w-full border border-white/5 ${status === "red" ? "bg-rose-500/40" : status === "yellow" ? "bg-amber-500/40" : status === "green" ? "bg-emerald-500/40" : "bg-white/5"}`}
                  ></div>
                );
              })}
            </>
          );
        })}
      </div>
    </div>
  );
}

export default function OpsGridPage({ data }) {
  const [selectedDate, setSelectedDate] = useState(data.calendar[0]);

  const nodes = useMemo(() => data.nodes.sort((a, b) => a.name.localeCompare(b.name)), [data.nodes]);
  const baselines = useMemo(() => {
    const out = {};
    data.baselines.forEach((b) => {
      out[b.nodeId] = b;
    });
    return out;
  }, [data.baselines]);

  return (
    <div className="p-6 space-y-4">
      <div className="text-white/50 text-xs font-mono uppercase tracking-wide">{SG_DISCLAIMER}</div>
      <div className="flex flex-wrap gap-2">
        {data.calendar.map((date) => (
          <SG_Btn key={date} onClick={() => setSelectedDate(date)} active={selectedDate === date} small>
            {date.slice(5)}
          </SG_Btn>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <SG_Chip label="Green = Normal" tone="green" />
        <SG_Chip label=">50% Risk" tone="yellow" />
        <SG_Chip label=">=100% Risk" tone="red" />
      </div>
      <SG_OpsGrid
        calendar={data.calendar}
        selectedDate={selectedDate}
        nodes={nodes}
        daysums={data.daysums}
        baselines={baselines}
      />
    </div>
  );
}

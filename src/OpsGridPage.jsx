// Ops Grid Page (dark) with independent upper visual and lower accordion map
// Lower map shows % vulnerability and vulnerable site counts (no wattage). Views are intentionally NOT synced.

import React, { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { MapPin } from "lucide-react";

/********************
 * Upper visual slot (replace with your shared-canvas implementation)
 * How to swap in your visual:
 *   1) Paste the React component from your shared canvas here and rename it to `UpperExternalVisual`.
 *   2) Or set `window.__USGV_UPPER__ = YourComponent` at runtime and it will render automatically.
 ********************/
function UpperExternalVisual() {
  // Render the user's provided visual exactly, defined below as UpperSlimlineGridResilience
  return <UpperSlimlineGridResilience />;
}

/********************
 * Upper Slimline Visual (from user's prototype) — names prefixed to avoid collisions
 ********************/
const SG_DISCLAIMER = "Prototype — defense visualization only — synthetic data — no operational guidance";

type SG_Status = "green" | "yellow" | "red";

type SG_NodeT = { id: string; name: string; type: "load" | "gen" | "sub"; x: number; y: number };
type SG_LineT = { id: string; from: string; to: string };

type SG_BaselineSummary = { nodeId: string; criticalOutageCount: number; minimalCutSet: string[] };

type SG_DaySummary = {
  dateISO: string;
  nodeId: string;
  criticalOutageCount: number;
  status: SG_Status;
  minimalCutSet: string[];
  outages: { id: string; kind: "planned" | "actual"; componentId: string }[];
};

function sgRiskStatus(baseline: number, today: number): SG_Status {
  if (today >= baseline) return "green";
  if (today >= Math.ceil(0.5 * baseline)) return "yellow";
  return "red";
}

function sgMulberry32(a: number) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Tiny synthetic grid ----------
const SG_NODES: SG_NodeT[] = [
  { id: "L1", name: "Base Alpha (Load)", type: "load", x: 120, y: 220 },
  { id: "L2", name: "Base Bravo (Load)", type: "load", x: 380, y: 120 },
  { id: "L3", name: "Base Charlie (Load)", type: "load", x: 520, y: 260 },
  { id: "L4", name: "Base Delta (Load)", type: "load", x: 260, y: 340 },
  { id: "L5", name: "Base Echo (Load)", type: "load", x: 540, y: 120 },
  { id: "S1", name: "Sub A", type: "sub", x: 220, y: 220 },
  { id: "S2", name: "Sub B", type: "sub", x: 320, y: 180 },
  { id: "S3", name: "Sub C", type: "sub", x: 460, y: 200 },
  { id: "G1", name: "Gen Plant 1", type: "gen", x: 80, y: 120 },
  { id: "G2", name: "Gen Plant 2", type: "gen", x: 600, y: 340 },
];

const SG_LINES: SG_LineT[] = [
  { id: "E1", from: "G1", to: "S1" },
  { id: "E2", from: "S1", to: "L1" },
  { id: "E3", from: "S1", to: "S2" },
  { id: "E4", from: "S2", to: "L2" },
  { id: "E5", from: "S2", to: "S3" },
  { id: "E6", from: "S3", to: "L3" },
  { id: "E7", from: "S3", to: "L5" },
  { id: "E8", from: "S2", to: "L4" },
  { id: "E9", from: "G2", to: "S3" },
  { id: "E10", from: "S1", to: "L4" },
];

const SG_BASELINES: SG_BaselineSummary[] = [
  { nodeId: "L1", criticalOutageCount: 3, minimalCutSet: ["E1", "E2", "E10"] },
  { nodeId: "L2", criticalOutageCount: 2, minimalCutSet: ["E3", "E4"] },
  { nodeId: "L3", criticalOutageCount: 3, minimalCutSet: ["E5", "E6", "E9"] },
  { nodeId: "L4", criticalOutageCount: 2, minimalCutSet: ["E8", "E10"] },
  { nodeId: "L5", criticalOutageCount: 2, minimalCutSet: ["E5", "E7"] },
];

const SG_LOAD_NODE_IDS = SG_BASELINES.map((b) => b.nodeId);

function sgBuildCalendar(
  nodeId: string,
  days = 60,
  scenario: "Baseline" | "Maintenance Squeeze" | "Storm Week" = "Baseline"
): SG_DaySummary[] {
  const baseline = SG_BASELINES.find((b) => b.nodeId === nodeId)!;
  const seed = nodeId.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const rand = sgMulberry32(seed);
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const out: SG_DaySummary[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    // scenario-driven knobs
    let plannedP = 0.25,
      actualP = 0.12; // Baseline
    if (scenario === "Maintenance Squeeze") {
      plannedP = 0.45;
      actualP = 0.1;
    }
    if (scenario === "Storm Week") {
      plannedP = 0.2;
      actualP = 0.28;
    }
    const planned = rand() < plannedP;
    const actual = rand() < actualP;
    const reduction = (planned ? 1 : 0) + (actual ? 1 : 0);
    const todayCount = Math.max(1, baseline.criticalOutageCount - reduction);
    const mset = [...baseline.minimalCutSet];
    const rotate = Math.floor(rand() * mset.length);
    const rotated = [...mset.slice(rotate), ...mset.slice(0, rotate)];
    out.push({
      dateISO: d.toISOString().slice(0, 10),
      nodeId,
      criticalOutageCount: todayCount,
      status: sgRiskStatus(baseline.criticalOutageCount, todayCount),
      minimalCutSet: rotated,
      outages: [
        ...(planned ? [{ id: `P-${i}`, kind: "planned" as const, componentId: rotated[0] }] : []),
        ...(actual ? [{ id: `A-${i}`, kind: "actual" as const, componentId: rotated[1] ?? rotated[0] }] : []),
      ],
    });
  }
  return out;
}

// DEV SELF-TESTS for upper visual
if (typeof window !== "undefined") {
  try {
    console.assert(sgRiskStatus(3, 3) === "green", "sgRiskStatus: expected green");
    console.assert(sgRiskStatus(3, 2) === "yellow", "sgRiskStatus: expected yellow");
    console.assert(sgRiskStatus(4, 1) === "red", "sgRiskStatus: expected red");

    const sample = sgBuildCalendar("L2", 5, "Baseline");
    console.assert(Array.isArray(sample) && sample.length === 5, "sgBuildCalendar: length 5");
    console.assert(sample.every((d) => d.nodeId === "L2"), "sgBuildCalendar: nodeId consistency");

    // Newline join sanity for brief text
    const jt = ["a", "b"].join("\n");
    console.assert(jt === "a\nb", "join uses \n newline");
  } catch (e) {
    console.warn("Upper visual dev self-tests failed:", e);
  }
}

// ---------- Atoms ----------
function SG_Chip({ label, tone }: { label: string; tone: SG_Status | "muted" }) {
  const toneClasses: Record<string, string> = {
    green: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
    yellow: "bg-amber-500/20 text-amber-300 border-amber-500/40",
    red: "bg-rose-500/20 text-rose-300 border-rose-500/40",
    muted: "bg-white/5 text-slate-300 border-white/10",
  };
  return <span className={`px-2 py-0.5 rounded border text-xs ${toneClasses[tone]}`}>{label}</span>;
}

function SG_Btn({ children, onClick, active, small }: { children: React.ReactNode; onClick?: () => void; active?: boolean; small?: boolean }) {
  return (
    <button onClick={onClick} className={`rounded-lg border border-white/15 ${active ? "bg-white/15" : "bg-white/10 hover:bg-white/15"} ${small ? "px-2 py-1 text-xs" : "px-3 py-2 text-sm"}`}>
      {children}
    </button>
  );
}

function SG_Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-3">
      <div className="text-slate-300 text-xs uppercase tracking-wide mb-1">{title}</div>
      <div className="bg-white/5 border border-white/10 rounded-xl p-3">{children}</div>
    </div>
  );
}

// ---------- Map (SVG, single overlay at a time; Compare overlays both) ----------
function SG_GridMap({
  criticalSet,
  baselineSet,
  mode,
  selectedNodeId,
}: {
  criticalSet: string[];
  baselineSet: string[];
  mode: "baseline" | "today" | "compare";
  selectedNodeId?: string;
}) {
  const nodes = SG_NODES;
  const lines = SG_LINES;
  const inSet = (id: string, set: string[]) => set.includes(id);

  return (
    <svg viewBox="0 0 680 420" className="w-full h-[420px] rounded-xl bg-[#0f1620] border border-white/10">
      {lines.map((ln) => {
        const from = nodes.find((n) => n.id === ln.from)!;
        const to = nodes.find((n) => n.id === ln.to)!;
        const inBase = inSet(ln.id, baselineSet);
        const inToday = inSet(ln.id, criticalSet);
        let stroke = "#60a5fa"; // default cool
        let width = 2;
        let dash: string | undefined;
        if (mode === "baseline" && inBase) {
          stroke = "#fbbf24";
          width = 4;
          dash = "6 4";
        }
        if (mode === "today" && inToday) {
          stroke = "#f87171";
          width = 4;
        }
        if (mode === "compare") {
          if (inBase && !inToday) {
            stroke = "#fbbf24";
            width = 4;
            dash = "6 4";
          }
          if (inToday) {
            stroke = "#f87171";
            width = 4;
            dash = undefined;
          }
        }
        return (
          <g key={ln.id}>
            <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={stroke} strokeWidth={width} strokeDasharray={dash} />
            <text x={(from.x + to.x) / 2} y={(from.y + to.y) / 2 - 6} className="fill-white/60 text-[10px]">
              {ln.id}
            </text>
          </g>
        );
      })}

      {nodes.map((n) => {
        const r = n.type === "load" ? 7 : n.type === "sub" ? 6 : 5;
        const color = n.type === "load" ? "#34d399" : n.type === "sub" ? "#93c5fd" : "#c084fc";
        const isSel = selectedNodeId === n.id;
        return (
          <g key={n.id}>
            <circle cx={n.x} cy={n.y} r={r + (isSel ? 2 : 0)} fill={color} opacity={isSel ? 0.95 : 0.8} />
            <text x={n.x + 10} y={n.y + 4} className="fill-white/80 text-[11px]">
              {n.id}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function SG_MonthCalendar({
  days,
  onPick,
  range,
  setRange,
}: {
  days: SG_DaySummary[];
  onPick: (d: SG_DaySummary) => void;
  range: 30 | 60 | 90;
  setRange: (r: 30 | 60 | 90) => void;
}) {
  const list = days.slice(0, range);
  const padded = [...list];
  while (padded.length < 42) padded.push(list[list.length - 1] ?? list[0]);

  const chip = (s: SG_Status) => (s === "green" ? "bg-emerald-500" : s === "yellow" ? "bg-amber-400" : "bg-rose-500");
  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <select
          className="bg-white/5 border border-white/10 rounded px-2 py-1 text-xs"
          value={range}
          onChange={(e) => setRange(Number(e.target.value) as 30 | 60 | 90)}
        >
          <option value={30}>Next 30 days</option>
          <option value={60}>Next 60 days</option>
          <option value={90}>Next 90 days</option>
        </select>
        <div className="text-xs text-slate-300">Tap a day to inspect</div>
      </div>
      <div className="grid grid-cols-7 gap-2">
        {padded.map((d, idx) => (
          <button
            key={d.dateISO + idx}
            onClick={() => onPick(d)}
            className="relative h-16 rounded-lg bg-white/5 border border-white/10 hover:bg-white/10 transition"
          >
            <div className="absolute top-1 left-2 text-xs text-slate-300">{d.dateISO.slice(5)}</div>
            <div className={`absolute bottom-2 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full ${chip(d.status)}`}></div>
          </button>
        ))}
      </div>
    </div>
  );
}

function UpperSlimlineGridResilience() {
  // Scenario switcher (3 canned patterns)
  type Scenario = "Baseline" | "Maintenance Squeeze" | "Storm Week";
  const [scenario, setScenario] = useState<Scenario>("Baseline");
  // Modes: Focus (baseline), Plan (calendar), Inspect (day)
  type Mode = "focus" | "plan" | "inspect";
  const [mode, setMode] = useState<Mode>("focus");
  const [selectedNodeId, setSelectedNodeId] = useState<string>(SG_LOAD_NODE_IDS[0]);
  const [calendarDays, setCalendarDays] = useState<SG_DaySummary[]>(() => sgBuildCalendar(SG_LOAD_NODE_IDS[0], 60, scenario));
  const [selectedDay, setSelectedDay] = useState<SG_DaySummary | undefined>(undefined);
  const [range, setRange] = useState<30 | 60 | 90>(30);
  const [view, setView] = useState<"today" | "baseline" | "compare">("today");
  const [copied, setCopied] = useState(false);

  const baseline = useMemo(() => SG_BASELINES.find((b) => b.nodeId === selectedNodeId)!, [selectedNodeId]);
  const node = useMemo(() => SG_NODES.find((n) => n.id === selectedNodeId)!, [selectedNodeId]);
  const statusNow: SG_Status = selectedDay ? selectedDay.status : "green";

  useEffect(() => {
    setCalendarDays(sgBuildCalendar(selectedNodeId, range, scenario));
    setSelectedDay(undefined);
    setView("today");
    setMode("focus");
  }, [selectedNodeId, scenario, range]);

  const contiguousSpan = useMemo(() => {
    if (!selectedDay) return "—";
    const idx = calendarDays.findIndex((d) => d.dateISO === selectedDay.dateISO);
    let left = idx,
      right = idx;
    while (left - 1 >= 0 && ["yellow", "red"].includes(calendarDays[left - 1].status)) left--;
    while (right + 1 < calendarDays.length && ["yellow", "red"].includes(calendarDays[right + 1].status)) right++;
    const days = right - left + 1;
    return `${days} day${days > 1 ? "s" : ""}`;
  }, [selectedDay, calendarDays]);

  const briefText = useMemo(() => {
    const lines = [
      "Grid Resilience Brief (Synthetic)",
      SG_DISCLAIMER,
      "",
      `Scenario: ${scenario}`,
      `Node: ${node.name}`,
      `Baseline set size: ${baseline.criticalOutageCount}`,
      selectedDay ? `Selected day: ${selectedDay.dateISO} — Today count: ${selectedDay.criticalOutageCount}` : "No day selected",
      selectedDay ? `Status: ${selectedDay.status.toUpperCase()}` : "",
      selectedDay ? `Active outages: ${selectedDay.outages.map((o) => `${o.kind}:${o.componentId}`).join(", ") || "None"}` : "",
    ];
    // FIX: use \n instead of a raw line break inside a string literal
    return lines.filter(Boolean).join("\n");
  }, [scenario, node.name, baseline.criticalOutageCount, selectedDay]);

  const copyBrief = async () => {
    try {
      await navigator.clipboard.writeText(briefText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      // ignore
    }
  };

  const mapMode = view === "compare" ? "compare" : view === "baseline" ? "baseline" : "today";
  const todaySet = selectedDay?.minimalCutSet ?? [];

  return (
    <div className="w-full text-slate-100">
      {/* Header */}
      <div className="mb-3 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="text-lg font-semibold">Grid Resilience — Slimline MVP</div>
          <span className="text-[11px] text-slate-400">{SG_DISCLAIMER}</span>
        </div>
        <div className="flex items-center gap-2">
          <select
            className="bg-white/5 border border-white/10 rounded-lg p-2 text-sm"
            value={selectedNodeId}
            onChange={(e) => setSelectedNodeId(e.target.value)}
          >
            {SG_LOAD_NODE_IDS.map((id) => (
              <option key={id} value={id}>
                {SG_NODES.find((n) => n.id === id)?.name}
              </option>
            ))}
          </select>
          {/* Big status bar for emergency clarity */}
          <div className="hidden md:flex items-center">
            <div
              className="rounded-lg px-3 py-2 text-sm font-semibold border border-white/15"
              style={{
                background:
                  statusNow === "red"
                    ? "rgba(248,113,113,0.18)"
                    : statusNow === "yellow"
                    ? "rgba(251,191,36,0.18)"
                    : "rgba(16,185,129,0.18)",
                color:
                  statusNow === "red"
                    ? "#fecaca"
                    : statusNow === "yellow"
                    ? "#fde68a"
                    : "#a7f3d0",
              }}
            >
              {statusNow === "red" ? "AT RISK" : statusNow === "yellow" ? "WATCH" : "SECURE"}
            </div>
          </div>
          {/* Scenario switcher */}
          <div className="hidden sm:flex items-center gap-2">
            <span className="text-xs text-slate-300">Scenario:</span>
            <select
              className="bg-white/5 border border-white/10 rounded-lg p-2 text-xs"
              value={scenario}
              onChange={(e) => setScenario(e.target.value as Scenario)}
              aria-label="Choose scenario"
            >
              <option value="Baseline">Baseline</option>
              <option value="Maintenance Squeeze">Maintenance Squeeze</option>
              <option value="Storm Week">Storm Week</option>
            </select>
          </div>
          <button
            className="rounded-lg border border-white/15 bg-white/10 hover:bg-white/15 px-3 py-2 text-sm"
            onClick={() => setMode("plan")}
            aria-label="Open calendar"
          >
            Calendar
          </button>
        </div>
      </div>

      {/* Map (dominant) */}
      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 lg:col-span-8">
          <SG_Section title="Transmission Topology (synthetic)">
            <SG_GridMap
              criticalSet={todaySet}
              baselineSet={baseline.minimalCutSet}
              mode={mapMode}
              selectedNodeId={selectedNodeId}
            />
            {mode === "inspect" && (
              <div className="mt-2 flex items-center gap-2 text-xs">
                <button
                  onMouseDown={() => setView("compare")}
                  onMouseUp={() => setView("today")}
                  onMouseLeave={() => setView("today")}
                  className="rounded border border-white/15 bg-white/10 hover:bg-white/15 px-2 py-1 text-xs"
                  aria-label="Hold to compare baseline vs today"
                  title="Press and hold: overlay baseline (amber dashed) with today (red)"
                >
                  Hold for Compare
                </button>
                <span className="text-slate-300">(releases back to Today)</span>
              </div>
            )}
          </SG_Section>
        </div>

        {/* Drawer (right column to keep one focus at a time) */}
        <div className="col-span-12 lg:col-span-4">
          {mode === "focus" && (
            <SG_Section title="Baseline">
              <div className="text-sm">
                Baseline set: <span className="font-semibold">{baseline.criticalOutageCount}</span>
              </div>
              <div className="text-xs text-slate-300 mt-1">Map shows topology only. Use Calendar to plan.</div>
            </SG_Section>
          )}

          {mode === "plan" && (
            <SG_Section title={`Calendar — ${scenario} (Next ${range} days)`}>
              <SG_MonthCalendar
                days={calendarDays}
                range={range}
                setRange={setRange}
                onPick={(d) => {
                  setSelectedDay(d);
                  setMode("inspect");
                  setView("today");
                }}
              />
            </SG_Section>
          )}

          {mode === "inspect" && selectedDay && (
            <SG_Section title="Day Drill‑Down">
              <div className="space-y-2 text-sm">
                <div>
                  Date: <span className="font-semibold">{selectedDay.dateISO}</span>
                </div>
                <div className="flex items-center gap-2">
                  <SG_Chip label={selectedDay.status.toUpperCase()} tone={selectedDay.status} />
                  <span>
                    Baseline → Today: <span className="font-semibold">{baseline.criticalOutageCount} → {selectedDay.criticalOutageCount}</span>
                  </span>
                </div>
                <div>
                  Time‑at‑Risk: <span className="font-semibold">{contiguousSpan}</span>
                </div>
                <div className="text-xs text-slate-300">
                  Outages: {selectedDay.outages.length ? selectedDay.outages.map((o) => `${o.kind}:${o.componentId}`).join(", ") : "None"}
                </div>
                <div className="pt-1">
                  <SG_Btn onClick={copyBrief}>Copy brief</SG_Btn>
                  {copied && <span className="ml-2 text-xs text-emerald-300">Copied!</span>}
                </div>
              </div>
            </SG_Section>
          )}
        </div>
      </div>

      <div className="mt-4 text-[11px] text-slate-400">
        Designed for minimal cognitive load: one primary focus per mode, compact drawer, single-map compare, and a scenario switcher to tell different stories. Synthetic data only.
      </div>
    </div>
  );
}

/********************
 * Shared helpers (pure)
 ********************/
export function formatBreadcrumb(selectedRegion, selectedBase) {
  const parts = ["World", "USA"]; // legacy helper retained for tests
  if (selectedRegion) parts.push(String(selectedRegion));
  if (selectedBase) parts.push(String(selectedBase));
  return parts.join(" > ");
}

export function tickIndex(current, steps) {
  const s = Math.max(1, Number(steps) || 1);
  const c = Math.max(0, Number(current) || 0);
  return (c + 1) % s;
}

export function formatPercent01(v) {
  const n = Math.max(0, Math.min(1, Number(v) || 0));
  return Math.round(n * 100) + "%";
}

export function labelVisibleForRadius(r) {
  return Number(r) >= 18; // small bubbles hide numbers until they grow
}

// Pure signal generator used by both visuals (demo-only normalization 0..1)
export function signalValue(metric, regionId, frame, windowName) {
  const seeds = { RVI: 0.0, "Reliability Stress": 0.7, "Weather Stress": 1.4, Congestion: 2.1 };
  const base = seeds[metric] ?? 0;
  const idPhase = (String(regionId).length % 5) * 0.5;
  const windowPhase = windowName === "7d" ? 0.8 : 0.0;
  const theta = ((frame % 24) / 24) * Math.PI * 2 + base + idPhase + windowPhase;
  return (Math.sin(theta) + 1) / 2; // 0..1
}

/********************
 * Page-level composition (USGV-only render)
 ********************/
export default function OpsGridPage() {
  // Render the upper visual (no header, no extra spacing) above the unchanged accordion map.
  // Independence confirmed: no sync between upper visual and accordion timeline/controls.
  return (
    <main className="p-4">
      <UpperExternalVisual />
      <USGridVulnerabilityAccordion />
    </main>
  );
}

/********************
 * Upper visual placeholder (kept for future use; not rendered)
 ********************/
function UpperDataVisualPlaceholder() {
  const [metric, setMetric] = useState("RVI");
  const [timeWindow, setTimeWindow] = useState("24h");
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setT((p) => tickIndex(p, 24)), 900);
    return () => clearInterval(id);
  }, [playing]);

  const value = signalValue(metric, "NAT", t, timeWindow);

  return (
    <Card className="bg-white/5 border-white/10 text-slate-100">
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs text-slate-400">National Indicator (demo)</div>
            <div className="text-2xl font-semibold">{formatPercent01(value)}</div>
            <div className="text-[11px] text-slate-400">Metric: {metric} • Window: {timeWindow} • T {t + 1}/24</div>
          </div>
          <div className="flex items-center gap-2">
            <select value={metric} onChange={(e) => setMetric(e.target.value)} className="bg-slate-800 text-slate-200 rounded p-1 text-xs">
              <option>RVI</option><option>Reliability Stress</option><option>Weather Stress</option><option>Congestion</option>
            </select>
            <select value={timeWindow} onChange={(e) => setTimeWindow(e.target.value)} className="bg-slate-800 text-slate-200 rounded p-1 text-xs">
              <option>24h</option><option>7d</option><option>30d</option>
            </select>
            <button onClick={() => setPlaying((p) => !p)} className="px-2 py-1 rounded bg-white/10 border border-white/10 text-xs hover:bg-white/20">
              {playing ? "Pause" : "Play"}
            </button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/********************
 * Lower accordion map (independent)
 ********************/
export function USGridVulnerabilityAccordion() {
  const [showMap, setShowMap] = useState(false);
  const [interconnection, setInterconnection] = useState("All");
  const [isoRegion, setIsoRegion] = useState("All");
  const [metric, setMetric] = useState("RVI");
  const [timeWindow, setTimeWindow] = useState("24h");
  const [selectedRegion, setSelectedRegion] = useState(null);
  const [selectedBase, setSelectedBase] = useState(null);
  const steps = 24;
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speedMs, setSpeedMs] = useState(1200);

  useEffect(() => {
    if (!showMap || !playing) return;
    const id = setInterval(() => setT((p) => tickIndex(p, steps)), speedMs);
    return () => clearInterval(id);
  }, [showMap, playing, steps, speedMs]);

  useEffect(() => {
    setSelectedRegion(isoRegion !== "All" ? isoRegion : null);
  }, [isoRegion]);

  useEffect(() => {
    setIsoRegion("All");
  }, [interconnection]);

  const accordionBodyId = "accordion-map-body";

  return (
    <div className="border border-white/10 rounded-2xl bg-white/5">
      <button
        aria-expanded={showMap}
        aria-controls={accordionBodyId}
        onClick={() => setShowMap((p) => !p)}
        className="w-full flex items-center justify-between p-3 text-sm text-slate-200 hover:bg-white/10 transition"
      >
        <span className="flex items-center gap-2">
          <MapPin className="w-4 h-4" />
          U.S. Grid Vulnerability Map
        </span>
        <span>{showMap ? "− Collapse" : "+ Expand"}</span>
      </button>

      <AnimatePresence>
        {showMap && (
          <motion.div
            id={accordionBodyId}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="overflow-hidden"
          >
            {/* Filters & Controls */}
            <div className="px-4 pt-4 grid grid-cols-2 md:grid-cols-4 gap-3 text-slate-200">
              <div>
                <label className="block text-[10px] uppercase tracking-wide text-slate-400">Interconnection</label>
                <select
                  aria-label="Interconnection filter"
                  value={interconnection}
                  onChange={(e) => setInterconnection(e.target.value)}
                  className="w-full mt-1 bg-slate-800 text-slate-200 rounded p-1 text-sm"
                >
                  <option>All</option><option>Eastern</option><option>Western</option><option>ERCOT</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-wide text-slate-400">ISO/RTO Region</label>
                <select
                  aria-label="ISO/RTO filter"
                  value={isoRegion}
                  onChange={(e) => setIsoRegion(e.target.value)}
                  className="w-full mt-1 bg-slate-800 text-slate-200 rounded p-1 text-sm"
                >
                  <option>All</option><option>PJM</option><option>MISO</option><option>SPP</option><option>CAISO</option><option>NYISO</option><option>ISO-NE</option><option>ERCOT</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-wide text-slate-400">Metric</label>
                <select
                  aria-label="Metric selector"
                  value={metric}
                  onChange={(e) => setMetric(e.target.value)}
                  className="w-full mt-1 bg-slate-800 text-slate-200 rounded p-1 text-sm"
                >
                  <option>RVI</option><option>Reliability Stress</option><option>Weather Stress</option><option>Congestion</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-wide text-slate-400">Time Window</label>
                <select
                  aria-label="Time window"
                  value={timeWindow}
                  onChange={(e) => setTimeWindow(e.target.value)}
                  className="w-full mt-1 bg-slate-800 text-slate-200 rounded p-1 text-sm"
                >
                  <option>24h</option><option>7d</option><option>30d</option>
                </select>
              </div>
            </div>

            {/* Time‑lapse controls */}
            <div className="px-4 pt-3 flex items-center gap-3 text-slate-200">
              <button
                aria-label={playing ? "Pause timeline" : "Play timeline"}
                onClick={() => setPlaying((p) => !p)}
                className="px-2 py-1 rounded bg-white/10 border border-white/10 text-xs hover:bg-white/20"
              >
                {playing ? "Pause" : "Play"}
              </button>
              <input
                aria-label="Timeline position"
                aria-valuetext={`T ${t + 1} of ${steps}`}
                type="range"
                min={0}
                max={steps - 1}
                value={t}
                onChange={(e) => setT(Number(e.target.value))}
                className="w-full accent-white/80"
              />
              <span className="text-xs text-white/70 w-24 text-right">T {t + 1} / {steps}</span>
              <select
                aria-label="Playback speed"
                value={speedMs}
                onChange={(e) => setSpeedMs(Number(e.target.value))}
                className="bg-slate-800 text-slate-200 rounded p-1 text-xs"
              >
                <option value={1600}>Slow</option><option value={1200}>Normal</option><option value={800}>Fast</option>
              </select>
            </div>

            {/* Map */}
            <div className="p-4">
              <div className="h-[420px]">
                <USGridMapView
                  t={t}
                  metric={metric}
                  interconnection={interconnection}
                  isoRegion={isoRegion}
                  timeWindow={timeWindow}
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/********************
 * Map view (SVG schematic)
 ********************/
function USGridMapView({ t = 0, interconnection = "All", isoRegion = "All", metric = "RVI", timeWindow = "24h" }) {
  // Regions with approximate positions and site counts (demo)
  const regions = useMemo(() => (
    [
      { id: "PJM", name: "PJM", interconnection: "Eastern", cx: 420, cy: 220, sites: 120 },
      { id: "MISO", name: "MISO", interconnection: "Eastern", cx: 560, cy: 230, sites: 95 },
      { id: "SPP", name: "SPP", interconnection: "Eastern", cx: 640, cy: 250, sites: 60 },
      { id: "CAISO", name: "CAISO", interconnection: "Western", cx: 220, cy: 240, sites: 75 },
      { id: "NYISO", name: "NYISO", interconnection: "Eastern", cx: 520, cy: 200, sites: 50 },
      { id: "ISO-NE", name: "ISO-NE", interconnection: "Eastern", cx: 560, cy: 190, sites: 40 },
      { id: "ERCOT", name: "ERCOT", interconnection: "ERCOT", cx: 540, cy: 330, sites: 85 },
    ]
  ), []);

  const bases = useMemo(() => (
    [
      { id: "Base Alpha", parentIso: "PJM", x: 424, y: 264 },
      { id: "Base Bravo", parentIso: "ERCOT", x: 624, y: 304 },
      { id: "Base Charlie", parentIso: "CAISO", x: 260, y: 280 },
    ]
  ), []);

  const radiusOf = (v) => 12 + v * 28; // consistent scale
  const colorOf = (v) => `hsl(${(1 - v) * 120} 70% 50%)`; // green->yellow->red

  const visibleInterconnection = interconnection === "All" ? null : interconnection;
  const focusIso = isoRegion !== "All" ? isoRegion : null;

  const renderRegions = regions
    .filter((r) => !visibleInterconnection || r.interconnection === visibleInterconnection)
    .map((r) => {
      const value = signalValue(metric, r.id, t, timeWindow);
      const opacity = focusIso ? (r.id === focusIso ? 0.9 : 0.25) : 0.9;
      const radius = radiusOf(value);
      const showNumber = labelVisibleForRadius(radius);
      const percentText = formatPercent01(value);
      const vulnerableSites = Math.round(r.sites * value);
      return { ...r, value, opacity, radius, showNumber, percentText, vulnerableSites };
    });

  const renderBases = bases
    .filter((b) => {
      const parent = regions.find((r) => r.id === b.parentIso);
      if (!parent) return false;
      if (visibleInterconnection && parent.interconnection !== visibleInterconnection) return false;
      return true;
    })
    .map((b) => ({ ...b, highlight: !focusIso || b.parentIso === focusIso }));

  const isEmpty = renderRegions.length === 0;

  return (
    <div className="relative w-full h-full rounded-2xl bg-slate-900/40 border border-white/10 overflow-hidden">
      {isEmpty ? (
        <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-300">No regions in view for current filters.</div>
      ) : (
        <svg viewBox="0 0 960 480" className="w-full h-full">
          {/* USA base outline (schematic) */}
          <path
            d="M75,260 L150,200 L250,190 L400,180 L500,190 L650,210 L800,240 L880,280 L890,340 L750,380 L600,360 L450,340 L300,330 L200,310 Z"
            fill="rgba(255,255,255,0.05)"
            stroke="rgba(255,255,255,0.3)"
            strokeWidth={1}
          />

          {/* Interconnection seams (schematic) */}
          <g stroke="rgba(255,255,255,0.2)" strokeDasharray="4 3" fill="none" vectorEffect="non-scaling-stroke">
            <path d="M400,180 L500,190 L500,320 L400,320 Z" />
            <path d="M500,190 L800,240 L800,360 L500,320 Z" />
            <path d="M450,320 L650,340 L650,420 L450,420 Z" />
          </g>

          {/* ISO/RTO bubbles */}
          <g>
            {renderRegions.map((r) => (
              <g key={r.id} opacity={r.opacity}>
                <circle cx={r.cx} cy={r.cy} r={r.radius} fill={colorOf(r.value)} opacity={r.opacity} />
                {/* Centered % */}
                {r.showNumber && (
                  <>
                    <text x={r.cx} y={r.cy - 2} textAnchor="middle" fontSize="10" stroke="black" strokeWidth="2" paintOrder="stroke" fill="white" opacity={0.7}>
                      {r.percentText}
                    </text>
                    <text x={r.cx} y={r.cy - 2} textAnchor="middle" fontSize="10" fill="white">{r.percentText}</text>
                    <text x={r.cx} y={r.cy + 12} textAnchor="middle" fontSize="9" stroke="black" strokeWidth="2" paintOrder="stroke" fill="white" opacity={0.7}>
                      {r.vulnerableSites} sites
                    </text>
                    <text x={r.cx} y={r.cy + 12} textAnchor="middle" fontSize="9" fill="white">{r.vulnerableSites} sites</text>
                  </>
                )}
              </g>
            ))}
          </g>

          {/* Partner bases */}
          <g>
            {renderBases.map((b) => (
              <rect
                key={b.id}
                x={b.x}
                y={b.y}
                width={8}
                height={8}
                transform={`rotate(45 ${b.x + 4} ${b.y + 4})`}
                fill={b.highlight ? "#facc15" : "#ffffff"}
                fillOpacity={b.highlight ? 0.95 : 0.6}
              />
            ))}
          </g>
        </svg>
      )}

      {/* Legend */}
      <div className="absolute bottom-2 left-2 text-[10px] text-white/85 bg-black/40 px-2 py-1 rounded">
        ● = {metric} | ◆ = Base (gold = focus) | Outline = ISO/RTO Region | Timeline T {t + 1}/24 | Window: {timeWindow}
      </div>
    </div>
  );
}

/********************
 * Dev Tests (console-only; do not affect runtime)
 ********************/
(function runDevTests() {
  try {
    // Legacy breadcrumb helper tests
    console.assert(formatBreadcrumb(null, null) === "World > USA", "breadcrumb base");

    // Percent formatting
    console.assert(formatPercent01(0.678) === "68%", "percent format rounding");

    // Label visibility threshold
    console.assert(labelVisibleForRadius(17) === false && labelVisibleForRadius(18) === true, "radius visibility threshold");

    // Signal function sanity: different frames should vary value
    const v1 = signalValue("RVI", "PJM", 0, "24h");
    const v2 = signalValue("RVI", "PJM", 6, "24h");
    console.assert(Math.abs(v1 - v2) > 0.01, "signalValue varies across frames");

    // Vulnerable sites calculation monotonic with value (example)
    const sites = 100;
    const rA = Math.round(sites * 0.2);
    const rB = Math.round(sites * 0.8);
    console.assert(rB >= rA, "vulnerable sites should increase with value");

    // Additional quick checks
    console.assert(tickIndex(23, 24) === 0, "tickIndex wraps at steps");
    console.assert(formatBreadcrumb("PJM", null) === "World > USA > PJM", "breadcrumb with region");

    // New tests (non-breaking)
    console.assert(formatPercent01(-0.2) === "0%", "formatPercent01 clamps low");
    console.assert(formatPercent01(1.2) === "100%", "formatPercent01 clamps high");
    console.assert(tickIndex(0, 1) === 0 && tickIndex(5, 0) === 0, "tickIndex handles edge steps");
    const sv = signalValue("RVI", "PJM", 3, "24h");
    console.assert(sv >= 0 && sv <= 1, "signalValue stays within [0,1]");

    // Ensure newline join behaviour matches expectation
    const j2 = ["x", "y"].filter(Boolean).join("\n");
    console.assert(j2 === "x\ny", "newline join uses \\n");
  } catch (e) {
    console.warn("Dev tests issue", e);
  }
})();

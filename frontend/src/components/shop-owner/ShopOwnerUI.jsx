"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, ArrowRight, CheckCircle2, Clock, Truck, Package } from "lucide-react";

const ACCENT_STYLES = {
  red: {
    ring: "hover:border-[#DC2626]/35",
    iconBg: "bg-[#DC2626]/10 text-[#DC2626] border-[#DC2626]/20",
    stroke: "#DC2626",
  },
  emerald: {
    ring: "hover:border-[#16A34A]/35",
    iconBg: "bg-[#16A34A]/10 text-[#16A34A] border-[#16A34A]/20",
    stroke: "#16A34A",
  },
  amber: {
    ring: "hover:border-[#F59E0B]/40",
    iconBg: "bg-[#F59E0B]/10 text-[#B45309] border-[#F59E0B]/25",
    stroke: "#F59E0B",
  },
  blue: {
    ring: "hover:border-[#2563EB]/35",
    iconBg: "bg-[#2563EB]/10 text-[#2563EB] border-[#2563EB]/20",
    stroke: "#2563EB",
  },
  charcoal: {
    ring: "hover:border-[#191919]/30",
    iconBg: "bg-[#191919]/5 text-[#191919] border-[#191919]/15",
    stroke: "#191919",
  },
};

export function PremiumMetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = "red",
  href,
  changeLabel,
  sparkline = [],
}) {
  const st = ACCENT_STYLES[tone] || ACCENT_STYLES.red;

  const miniPath = React.useMemo(() => {
    if (!sparkline || sparkline.length < 2) return "";
    const max = Math.max(...sparkline, 1);
    const min = Math.min(...sparkline, 0);
    const span = Math.max(max - min, 1);
    return sparkline
      .map((v, i) => {
        const x = (i / (sparkline.length - 1)) * 72;
        const y = 24 - ((v - min) / span) * 20;
        return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }, [sparkline]);

  const inner = (
    <div
      className={`group relative rounded-2xl bg-white border border-[#E5E7EB]/90 p-4 sm:p-5 shadow-[0_4px_20px_-12px_rgba(25,25,25,0.08)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_30px_-14px_rgba(25,25,25,0.16)] ${st.ring}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${st.iconBg}`}>
          {Icon && <Icon className="w-4.5 h-4.5" />}
        </div>

        {miniPath ? (
          <svg width="72" height="28" viewBox="0 0 72 28" className="overflow-visible shrink-0 opacity-85">
            <path d={miniPath} fill="none" stroke={st.stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : changeLabel ? (
          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#F8F8F8] border border-[#E5E7EB] text-[10px] font-bold text-[#191919]">
            {changeLabel}
          </span>
        ) : null}
      </div>

      <div className="mt-3.5 space-y-1">
        <p className="text-[11px] font-bold uppercase tracking-wider text-[#6B7280] truncate">{title}</p>
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-xl sm:text-2xl font-black text-[#191919] tabular-nums tracking-tight truncate">
            {value}
          </p>
          {href && (
            <ArrowUpRight className="w-4 h-4 text-[#6B7280] opacity-0 group-hover:opacity-100 group-hover:text-[#DC2626] transition-all shrink-0" />
          )}
        </div>
        {subtitle && <p className="text-[11px] text-[#6B7280] font-medium truncate">{subtitle}</p>}
      </div>
    </div>
  );

  return href ? <Link href={href} className="block">{inner}</Link> : inner;
}

export function AreaSparklineChart({
  data = [],
  height = 200,
  color = "#DC2626",
  valuePrefix = "₹",
  emptyText = "No sales data in selected range",
}) {
  const [hoverIdx, setHoverIdx] = useState(null);

  if (!data || data.length === 0) {
    return (
      <div className="h-[180px] flex items-center justify-center text-xs font-medium text-[#6B7280]">
        {emptyText}
      </div>
    );
  }

  const width = 560;
  const padX = 16;
  const padY = 18;
  const chartW = width - padX * 2;
  const chartH = height - padY * 2;
  const vals = data.map((d) => Number(d.value || 0));
  const maxVal = Math.max(...vals, 1);

  const pts = data.map((d, i) => {
    const x = data.length === 1 ? width / 2 : padX + (i / (data.length - 1)) * chartW;
    const y = padY + chartH - (Number(d.value || 0) / maxVal) * chartH;
    return { x, y, ...d };
  });

  const linePath = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const areaPath = `${linePath} L${pts[pts.length - 1].x.toFixed(1)},${(padY + chartH).toFixed(1)} L${pts[0].x.toFixed(1)},${(padY + chartH).toFixed(1)} Z`;

  const active = hoverIdx !== null ? pts[hoverIdx] : pts[pts.length - 1];

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs px-1">
        <span className="font-semibold text-[#6B7280]">{active?.label}</span>
        <span className="font-black text-[#191919] tabular-nums">
          {valuePrefix}
          {Number(active?.value || 0).toLocaleString("en-IN")}
          {active?.meta ? ` • ${active.meta}` : ""}
        </span>
      </div>

      <div className="w-full overflow-x-auto no-scrollbar">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[300px] h-auto select-none"
          role="img"
          aria-label="Trend chart"
        >
          <defs>
            <linearGradient id="ruchiAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.22" />
              <stop offset="100%" stopColor={color} stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {[0.25, 0.5, 0.75, 1].map((g, idx) => (
            <line
              key={idx}
              x1={padX}
              x2={width - padX}
              y1={padY + chartH * (1 - g)}
              y2={padY + chartH * (1 - g)}
              stroke="#E5E7EB"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
          ))}

          {pts.length > 1 && <path d={areaPath} fill="url(#ruchiAreaGrad)" />}
          {pts.length > 1 && (
            <path d={linePath} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          )}

          {pts.map((p, i) => (
            <g
              key={i}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer"
            >
              <circle cx={p.x} cy={p.y} r="12" fill="transparent" />
              <circle
                cx={p.x}
                cy={p.y}
                r={hoverIdx === i ? 5 : 3}
                fill={hoverIdx === i ? color : "#FFFFFF"}
                stroke={color}
                strokeWidth="2"
              />
            </g>
          ))}
        </svg>
      </div>

      <div className="flex items-center justify-between text-[10px] font-semibold text-[#6B7280] px-1">
        <span>{data[0]?.label}</span>
        {data.length > 2 && <span>{data[Math.floor(data.length / 2)]?.label}</span>}
        <span>{data[data.length - 1]?.label}</span>
      </div>
    </div>
  );
}

export function InventoryHealthMeter({
  total = 0,
  healthy = 0,
  low = 0,
  outOfStock = 0,
  incomingUnits = 0,
}) {
  const safeTotal = Math.max(total, 1);
  const healthyPct = Math.round((healthy / safeTotal) * 100);
  const lowPct = Math.round((low / safeTotal) * 100);
  const outPct = Math.max(0, 100 - healthyPct - lowPct);

  return (
    <div className="space-y-4">
      <div className="h-3 w-full rounded-full bg-[#F8F8F8] border border-[#E5E7EB] overflow-hidden flex">
        {healthy > 0 && (
          <div className="bg-[#16A34A] h-full transition-all duration-500" style={{ width: `${healthyPct}%` }} />
        )}
        {low > 0 && (
          <div className="bg-[#F59E0B] h-full transition-all duration-500" style={{ width: `${lowPct}%` }} />
        )}
        {outOfStock > 0 && (
          <div className="bg-[#DC2626] h-full transition-all duration-500" style={{ width: `${outPct}%` }} />
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <div className="p-3 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB]">
          <span className="flex items-center gap-1.5 text-[10px] font-black uppercase text-[#6B7280]">
            <span className="w-2 h-2 rounded-full bg-[#16A34A]" /> Healthy
          </span>
          <p className="text-base font-black text-[#191919] mt-1 tabular-nums">{healthy}</p>
        </div>
        <div className="p-3 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB]">
          <span className="flex items-center gap-1.5 text-[10px] font-black uppercase text-[#6B7280]">
            <span className="w-2 h-2 rounded-full bg-[#F59E0B]" /> Low Stock
          </span>
          <p className="text-base font-black text-[#B45309] mt-1 tabular-nums">{low}</p>
        </div>
        <div className="p-3 rounded-xl bg-[#F8F8F8] border border-[#E5E7EB]">
          <span className="flex items-center gap-1.5 text-[10px] font-black uppercase text-[#6B7280]">
            <span className="w-2 h-2 rounded-full bg-[#DC2626]" /> Out of Stock
          </span>
          <p className="text-base font-black text-[#DC2626] mt-1 tabular-nums">{outOfStock}</p>
        </div>
        <div className="p-3 rounded-xl bg-[#2563EB]/5 border border-[#2563EB]/20">
          <span className="flex items-center gap-1.5 text-[10px] font-black uppercase text-[#2563EB]">
            <Truck className="w-3 h-3" /> Incoming WH
          </span>
          <p className="text-base font-black text-[#2563EB] mt-1 tabular-nums">{incomingUnits}</p>
        </div>
      </div>
    </div>
  );
}

const TRANSFER_STEPS = [
  { key: "PENDING", label: "Requested", icon: Clock },
  { key: "APPROVED", label: "Approved", icon: CheckCircle2 },
  { key: "DISPATCHED", label: "Dispatched", icon: Package },
  { key: "IN_TRANSIT", label: "In Transit", icon: Truck },
  { key: "DELIVERED", label: "Synced", icon: CheckCircle2 },
];

export function TransferMiniTimeline({ status }) {
  const s = String(status || "PENDING").toUpperCase();
  const idxMap = {
    PENDING: 0,
    APPROVED: 1,
    DISPATCHED: 2,
    IN_TRANSIT: 3,
    ARRIVED: 3,
    DELIVERED: 4,
    PARTIALLY_DELIVERED: 4,
    COMPLETED: 4,
  };
  const activeIdx = idxMap[s] ?? 0;

  return (
    <div className="flex items-center gap-1 pt-2">
      {TRANSFER_STEPS.map((step, i) => {
        const done = i <= activeIdx;
        return (
          <React.Fragment key={step.key}>
            <div className="flex flex-col items-center gap-1 min-w-[44px]">
              <div
                className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black ${
                  done ? "bg-[#DC2626] text-white" : "bg-[#E5E7EB] text-[#6B7280]"
                }`}
              >
                {i + 1}
              </div>
              <span className={`text-[9px] font-bold ${done ? "text-[#191919]" : "text-[#6B7280]"}`}>
                {step.label}
              </span>
            </div>
            {i < TRANSFER_STEPS.length - 1 && (
              <div className={`flex-1 h-0.5 mb-3 ${i < activeIdx ? "bg-[#DC2626]" : "bg-[#E5E7EB]"}`} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

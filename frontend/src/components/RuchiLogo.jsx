"use client";

import React from "react";

export default function RuchiLogo({
  showText = true,
  subtitle = null,
  size = "md",
  dark = false,
}) {
  const iconSize = size === "sm" ? "w-8 h-8" : size === "lg" ? "w-11 h-11" : "w-9 h-9";
  const titleSize = size === "sm" ? "text-sm" : size === "lg" ? "text-xl" : "text-base";

  return (
    <div className="inline-flex items-center gap-2.5 shrink-0">
      <img
        src="/ruchi-icon.svg"
        alt="Ruchi Store"
        className={`${iconSize} object-contain shrink-0`}
      />
      {showText && (
        <div className="leading-none">
          <span className={`${titleSize} font-black tracking-tight block ${dark ? "text-white" : "text-slate-900"}`}>
            <span className="text-red-600">RUCHI</span> STORE
          </span>
          {subtitle && (
            <span className="text-[10px] font-bold uppercase tracking-wider text-red-600 block mt-0.5">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

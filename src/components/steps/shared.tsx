"use client";

import type { Option } from "@/lib/types";
import type { ReactNode } from "react";

export function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-white/[0.06] bg-[#131C31]/80 p-6">
      <div className="mb-5">
        <h3 className="text-base font-semibold text-white">{title}</h3>
        <p className="mt-1 text-sm leading-relaxed text-slate-400">
          {description}
        </p>
      </div>
      {children}
    </div>
  );
}

export function OptionGrid({
  options,
  selected,
  onSelect,
  columns = 3,
}: {
  options: Option[];
  selected: string;
  onSelect: (value: string) => void;
  columns?: number;
}) {
  return (
    <div
      className={`grid gap-2 ${columns === 2 ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3"}`}
    >
      {options.map((option) => {
        const isSelected = selected === option.value;
        return (
          <button
            key={option.value}
            onClick={() => onSelect(option.value)}
            className={`rounded-xl border px-3 py-2.5 text-left text-sm transition-all ${
              isSelected
                ? "border-amber-500/40 bg-amber-500/10 text-amber-300 shadow-sm shadow-amber-500/5"
                : "border-white/[0.06] bg-white/[0.02] text-slate-300 hover:border-white/10 hover:bg-white/[0.04]"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function TextField({
  label,
  placeholder,
  value,
  onChange,
  multiline = false,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
}) {
  const inputClassName =
    "w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none transition-all focus:border-amber-500/30 focus:bg-white/[0.05] focus:ring-1 focus:ring-amber-500/20";

  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-slate-300">
        {label}
      </label>
      {multiline ? (
        <textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          rows={3}
          className={`${inputClassName} resize-none`}
        />
      ) : (
        <input
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className={inputClassName}
        />
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { BookOpen, ChevronDown, ChevronUp } from "lucide-react";
import type { Citation } from "@/lib/api";

interface CitationBadgeProps {
  citation: Citation;
}

export function CitationBadge({ citation }: CitationBadgeProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-700">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left hover:bg-slate-100 rounded-lg transition-colors"
      >
        <span className="flex items-center gap-1.5 font-medium text-slate-800 truncate">
          <BookOpen className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
          <span className="truncate">{citation.documentName}</span>
          <span className="shrink-0 rounded bg-indigo-50 px-1.5 py-0.5 text-[11px] font-semibold text-indigo-700">
            Page {citation.pageNumber}
          </span>
        </span>
        {expanded ? (
          <ChevronUp className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
        )}
      </button>
      {expanded && (
        <div className="border-t border-slate-200 px-2.5 py-2 text-slate-600 leading-relaxed whitespace-pre-wrap">
          {citation.snippet}
        </div>
      )}
    </div>
  );
}


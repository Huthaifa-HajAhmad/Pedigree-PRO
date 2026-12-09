import { Camera, X } from "lucide-react";
import { LegendSymbol } from "./LegendSymbol";
import type { LegendCategories, LegendEntry } from "./types";

/** A large, white-background legend for slides and publication figures. Closes on Escape. */
export function PublicationLegendModal({ categories, onClose }: { categories: LegendCategories; onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-6 animate-in fade-in duration-200">
      <div className="bg-white text-slate-900 rounded-xl shadow-2xl border border-slate-100 max-w-4xl w-full flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div>
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <Camera className="w-4 h-4 text-primary" />
              Publication-Ready Legend
            </h3>
            <p className="text-[11px] text-slate-500">Optimized layout for presentation slides, publication figures, or screenshots.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 transition-colors p-1.5 rounded-lg hover:bg-slate-200/50"
            aria-label="Close publication legend"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Grid */}
        <div className="p-8 grid grid-cols-4 gap-8 bg-white overflow-y-auto max-h-[70vh]">
          <LegendColumn title="Sex &amp; Shapes" items={categories.shapes} />
          <LegendColumn title="Status & Flags" items={categories.status} />
          <LegendColumn title="Phenotypes / Shading" items={categories.shading} />
          <LegendColumn title="Relationships" items={categories.relations} />
        </div>

        {/* Footer hint */}
        <div className="px-6 py-3 border-t border-slate-100 bg-slate-50 flex items-center justify-between text-[10px] text-slate-400">
          <span>Press <kbd className="bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded font-mono text-[9px] shadow-xs">Esc</kbd> to close modal</span>
          <span className="font-semibold text-primary/80">Pedigree PRO Publication Suite</span>
        </div>
      </div>
    </div>
  );
}

function LegendColumn({ title, items }: { title: string; items: LegendEntry[] }) {
  return (
    <div className="space-y-4">
      <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100 pb-2">
        {title}
      </h4>
      {items.length > 0 ? (
        <div className="space-y-3">
          {items.map((e) => (
            <div key={e.key} className="flex items-center gap-3">
              <div className="flex-shrink-0 flex items-center justify-center w-7 h-7 rounded bg-slate-50 border border-slate-100 shadow-xs">
                <LegendSymbol k={e.key} isPublication={true} />
              </div>
              <span className="text-[11px] font-semibold text-slate-700">{e.label}</span>
            </div>
          ))}
        </div>
      ) : (
        <span className="text-[10px] text-slate-400 italic block pt-1">None active</span>
      )}
    </div>
  );
}

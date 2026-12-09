import { Sparkles, Heart } from "lucide-react";
import { getAppVersion } from "@/lib/version";
import { RELEASE_NOTES } from "@/pages/whats-new/whats-new-data";
import { ReleaseEntry } from "@/pages/whats-new/ReleaseEntry";

export default function WhatsNewPage() {
  return (
    <div className="flex h-full bg-background animate-in fade-in duration-200">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-2xl mx-auto px-6 py-8 space-y-8">
          <div className="flex items-center gap-3 border-b border-border/60 pb-5">
            <div className="w-10 h-10 rounded-xl bg-primary/[0.08] flex items-center justify-center shadow-sm shadow-primary/4 p-2">
              <Sparkles className="w-full h-full text-primary animate-pulse" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">What's New</h1>
              <p className="text-xs text-muted-foreground mt-0.5">Recent updates, features, and fixes in Pedigree PRO</p>
            </div>
          </div>

          <div className="relative border-l border-border pl-6 ml-3 space-y-8 my-2">
            {RELEASE_NOTES.map((release) => (
              <ReleaseEntry key={release.version} release={release} />
            ))}
          </div>

          <div className="flex items-center gap-1.5 text-xs text-muted-foreground/60 border-t border-border/40 pt-5">
            <Heart className="w-3.5 h-3.5 text-destructive" />
            <span>Pedigree PRO {getAppVersion()} · Built for clinical genetics</span>
          </div>
        </div>
      </div>
    </div>
  );
}

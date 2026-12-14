import { Dna } from "lucide-react";

interface ImportingStepProps {
  importMode: string;
}

export function ImportingStep({ importMode }: ImportingStepProps) {
  return (
    <div className="flex flex-col items-center justify-center py-10 gap-3">
      <Dna className="w-8 h-8 animate-spin text-primary" aria-hidden="true" />
      <div className="text-xs font-medium text-muted-foreground">
        {importMode === "legacy" ? "Migrating database…" : "Importing pedigree…"}
      </div>
    </div>
  );
}

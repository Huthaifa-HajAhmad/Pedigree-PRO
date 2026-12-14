import { Info, BookOpen, ExternalLink, Activity } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

interface InbreedingInfoModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function InbreedingInfoModal({ open, onOpenChange }: InbreedingInfoModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg p-5 gap-4 text-foreground">
        <DialogHeader className="pb-3 border-b border-border">
          <DialogTitle className="flex items-center gap-2 text-foreground">
            <Activity className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
            <span>Coefficient of Inbreeding (F)</span>
          </DialogTitle>
          <DialogDescription>
            Clinical utility and reference guidelines for consanguineous relationships.
          </DialogDescription>
        </DialogHeader>

        {/* What is F */}
        <section className="space-y-1.5">
          <h3 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
            <span>What is the Inbreeding Coefficient (F)?</span>
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            The Coefficient of Inbreeding (<span className="font-semibold text-primary">F</span>) measures the
            probability that a person inherits two copies of the same gene variant (allele) from a common ancestor
            (known as being <strong className="font-semibold text-foreground">Identical by Descent</strong> or{" "}
            <strong className="font-semibold text-foreground">IBD</strong>). It represents the estimated percentage of
            the individual&apos;s entire genome that is homozygous due to consanguinity.
          </p>
        </section>

        {/* Relationship Table */}
        <section className="space-y-2">
          <h3 className="text-xs font-semibold text-foreground">Relationship Benchmarks</h3>
          <div className="border border-border rounded-lg overflow-hidden text-xs bg-card">
            <div className="grid grid-cols-2 bg-muted/60 px-3 py-1.5 font-medium text-muted-foreground border-b border-border">
              <span>Relationship Type</span>
              <span className="text-right">Coefficient (F)</span>
            </div>
            <div className="divide-y divide-border">
              <div className="grid grid-cols-2 px-3 py-1.5 hover:bg-muted/30">
                <span>1st-Degree (Parent-Child, Full Siblings)</span>
                <span className="text-right font-mono font-semibold text-foreground">25.00% (1/4)</span>
              </div>
              <div className="grid grid-cols-2 px-3 py-1.5 hover:bg-muted/30">
                <span>2nd-Degree (Uncle-Niece, Half-Siblings)</span>
                <span className="text-right font-mono font-semibold text-foreground">12.50% (1/8)</span>
              </div>
              <div className="grid grid-cols-2 px-3 py-1.5 hover:bg-muted/30">
                <span>1st Cousins</span>
                <span className="text-right font-mono font-semibold text-foreground">6.25% (1/16)</span>
              </div>
              <div className="grid grid-cols-2 px-3 py-1.5 hover:bg-muted/30">
                <span>1st Cousins Once Removed</span>
                <span className="text-right font-mono font-semibold text-foreground">3.13% (1/32)</span>
              </div>
              <div className="grid grid-cols-2 px-3 py-1.5 hover:bg-muted/30">
                <span>2nd Cousins</span>
                <span className="text-right font-mono font-semibold text-foreground">1.56% (1/64)</span>
              </div>
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground">Benchmark values assume non-inbred common ancestors.</p>
        </section>

        {/* Clinical Significance */}
        <section className="space-y-1.5 bg-muted/40 p-3 rounded-lg border border-border">
          <h3 className="text-xs font-semibold text-foreground">Clinical Significance</h3>
          <p className="text-[11px] text-muted-foreground leading-relaxed">
            Consanguinity increases the chance that offspring will inherit a disease-causing recessive gene variant from
            both parents, causing a rare autosomal recessive genetic disorder. For first cousins with a baseline{" "}
            <span className="font-semibold text-foreground">F = 6.25%</span> and no prior family history, the risk of
            congenital anomalies or recessive disorders is estimated to be about{" "}
            <span className="font-semibold text-foreground">1.7% to 2.8%</span> above the general population risk of
            3–4%.
          </p>
        </section>

        {/* Citations */}
        <section className="space-y-2 border-t border-border pt-3">
          <h3 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
            <span>Evidence &amp; Guidelines References</span>
          </h3>
          <div className="space-y-2.5">
            {/* Wright */}
            <div className="text-[11px] leading-relaxed border-l-2 border-primary/40 pl-2.5">
              <div className="font-semibold text-foreground">Wright, Sewall (1922)</div>
              <div className="text-muted-foreground">
                &ldquo;Coefficients of inbreeding and relationship.&rdquo; <em>The American Naturalist</em>, 56(645),
                330–338.
              </div>
              <a
                href="https://doi.org/10.1086/279872"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-primary hover:underline text-[10px] mt-0.5"
              >
                <span>DOI: 10.1086/279872</span>
                <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
              </a>
            </div>

            {/* Bennett */}
            <div className="text-[11px] leading-relaxed border-l-2 border-primary/40 pl-2.5">
              <div className="font-semibold text-foreground">Bennett, R. L., et al. (2021)</div>
              <div className="text-muted-foreground">
                &ldquo;Consanguineous couples: Recommendations for genetic counseling and clinical screening.&rdquo;{" "}
                <em>Journal of Genetic Counseling</em>, 30(4), 957–976.
              </div>
              <a
                href="https://doi.org/10.1002/jgc4.1421"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-primary hover:underline text-[10px] mt-0.5"
              >
                <span>DOI: 10.1002/jgc4.1421</span>
                <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>
      </DialogContent>
    </Dialog>
  );
}

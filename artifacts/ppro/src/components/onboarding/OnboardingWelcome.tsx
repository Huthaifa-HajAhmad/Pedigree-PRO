import { Shield, Lock, Sparkles, ArrowRight, Dna, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

// The three highlights on the welcome screen.
const FEATURES: { icon: LucideIcon; boxClass: string; iconClass: string; title: string; text: string }[] = [
  {
    icon: Lock,
    boxClass: "w-8 h-8 rounded-lg bg-teal-500/10 flex items-center justify-center shrink-0",
    iconClass: "w-4 h-4 text-teal-600 dark:text-teal-400",
    title: "100% Local Privacy",
    text: "Your data is saved securely on your local computer. There are no cloud servers, and your patients' sensitive files are never transferred over the internet.",
  },
  {
    icon: Shield,
    boxClass: "w-8 h-8 rounded-lg bg-indigo-500/10 flex items-center justify-center shrink-0",
    iconClass: "w-4 h-4 text-indigo-600 dark:text-indigo-400",
    title: "Secure Access Control",
    text: "Your profile is secured on your device, ensuring your edits are properly saved and allowing you to make safe backups without needing complex passwords.",
  },
  {
    icon: Sparkles,
    boxClass: "w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center shrink-0",
    iconClass: "w-4 h-4 text-amber-600 dark:text-amber-400",
    title: "Private Collaborative Sharing",
    text: "Share pedigrees securely with other colleagues. The files are locked so that only the recipient you choose can open and view them.",
  },
];

/** Step 1: the welcome screen with the three highlights and the button to start the profile form. */
export function OnboardingWelcome({ onNext }: { onNext: () => void }) {
  return (
    <div className="w-full flex-1 flex flex-col items-center text-center animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="w-16 h-16 rounded-2xl bg-primary/[0.08] flex items-center justify-center mb-6 shadow-md shadow-primary/4 p-3.5">
        <Dna className="w-full h-full text-primary animate-pulse" />
      </div>
      <h1 className="text-2xl font-bold tracking-tight text-foreground">
        Welcome to Pedigree PRO
      </h1>
      <p className="text-muted-foreground text-sm mt-2 max-w-md">
        A modern, offline-first clinical pedigree editor designed for Genomic researchers and Healthcare professionals.
      </p>

      <div className="w-full space-y-4 my-8 text-left max-w-md">
        {FEATURES.map(({ icon: Icon, boxClass, iconClass, title, text }) => (
          <div key={title} className="flex gap-4 p-3 rounded-lg border border-border/55 bg-muted/20 hover:bg-muted/40 transition-colors">
            <div className={boxClass}>
              <Icon className={iconClass} />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">{title}</h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                {text}
              </p>
            </div>
          </div>
        ))}
      </div>

      <Button onClick={onNext} className="w-full max-w-md gap-2" size="lg">
        Set Up Profile
        <ArrowRight className="w-4 h-4" />
      </Button>
    </div>
  );
}

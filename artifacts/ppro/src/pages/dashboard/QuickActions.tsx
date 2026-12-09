import { Link } from "wouter";
import { Plus, Upload, UserPlus, ChevronRight } from "lucide-react";

const quickActions = [
  { label: "New Pedigree", icon: Plus,     href: "/pedigrees?action=new",    testId: "quick-new-pedigree" },
  { label: "New Patient",  icon: UserPlus, href: "/patients?action=new",     testId: "quick-new-patient"  },
  { label: "Import PED",   icon: Upload,   href: "/pedigrees?action=import", testId: "quick-import"        },
];

/** Shortcut links to create a pedigree or patient, or import a PED file. */
export function QuickActions() {
  return (
    <div className="border border-border rounded-xl bg-card overflow-hidden flex-shrink-0">
      <div className="px-5 py-3.5 border-b border-border">
        <span className="text-sm font-medium text-foreground">Quick Actions</span>
      </div>
      <div className="p-3 flex flex-col gap-2">
        {quickActions.map(({ label, icon: Icon, href, testId }) => (
          <Link key={label} href={href}>
            <div
              data-testid={testId}
              className="flex items-center gap-3 px-3 py-2.5 rounded-lg border border-border hover:border-primary/50 hover:bg-primary/5 transition-all cursor-pointer group"
            >
              <div className="w-7 h-7 rounded-md bg-primary/10 flex items-center justify-center flex-shrink-0 group-hover:bg-primary/20 transition-colors">
                <Icon className="w-3.5 h-3.5 text-primary" />
              </div>
              <span className="text-sm text-muted-foreground group-hover:text-foreground transition-colors">{label}</span>
              <ChevronRight className="w-3.5 h-3.5 ml-auto text-muted-foreground/40 group-hover:text-primary/60 transition-colors" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

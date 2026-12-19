import type { ReactNode } from "react";

interface PageHeaderProps {
  icon: React.ElementType;
  title: string;
  subtitle: string;
  actions?: ReactNode;
}

export function PageHeader({ icon: Icon, title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
      <div>
        <div className="flex items-center gap-2.5 mb-1">
          <Icon className="w-5 h-5 text-muted-foreground" />
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
        </div>
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

import type { ReactNode } from "react";

/** One clickable action row in the layout menu: an icon, a bold title and a short description. */
export function CommandItem({
  icon, title, description, onClick, disabled = false, className,
}: {
  icon: ReactNode;
  title: ReactNode;
  description: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  className: string;
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={className}>
      {icon}
      <div>
        <div className="text-xs font-semibold text-foreground">{title}</div>
        <div className="text-[11px] text-muted-foreground">{description}</div>
      </div>
    </button>
  );
}

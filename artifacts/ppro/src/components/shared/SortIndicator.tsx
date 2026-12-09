// Arrow beside a sortable column heading: faint up-and-down when the column is unsorted, otherwise its direction.
import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";

interface SortIndicatorProps {
  active: boolean;
  dir: "asc" | "desc";
}

export function SortIndicator({ active, dir }: SortIndicatorProps) {
  if (!active) return <ArrowUpDown className="w-3 h-3 text-muted-foreground/30" />;
  return dir === "asc" ? <ArrowUp className="w-3 h-3 text-primary" /> : <ArrowDown className="w-3 h-3 text-primary" />;
}

import { Search } from "lucide-react";
import type { ChangeEvent } from "react";

interface SearchBarProps {
  value: string;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  testId?: string;
}

export function SearchBar({ value, onChange, placeholder = "Search...", testId }: SearchBarProps) {
  return (
    <div className="mb-4 relative">
      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
      <input
        data-testid={testId ?? "input-search"}
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        className="w-full h-10 pl-10 pr-4 bg-card border border-border rounded-full text-sm outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-ring/40 transition-colors placeholder:text-muted-foreground"
      />
    </div>
  );
}

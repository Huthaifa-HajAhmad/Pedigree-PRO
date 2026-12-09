import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "./EmptyState";

interface QueryErrorStateProps {
  title: string;
  onRetry: () => void;
}

/**
 * Shown when a data request fails. It is different from an empty list, so
 * users do not think their data is gone.
 */
export function QueryErrorState({ title, onRetry }: QueryErrorStateProps) {
  return (
    <EmptyState
      icon={AlertTriangle}
      title={title}
      description="The data could not be loaded. It may still be saved on this device."
      action={
        <Button variant="outline" size="sm" onClick={onRetry}>
          Retry
        </Button>
      }
    />
  );
}

import { useEffect, useRef } from "react";
import type { useToast } from "@/hooks/use-toast";

type ToastFn = ReturnType<typeof useToast>["toast"];

/** Shows a short hint the first time two or more people are selected. */
export function useSelectionToast(selectedCount: number, toast: ToastFn) {
  const prevSelectedCountRef = useRef(0);
  useEffect(() => {
    if (selectedCount >= 2 && prevSelectedCountRef.current < 2) {
      toast({
        title: "Multi-Node Selection Active",
        description: "Use the side panel to edit bulk properties, align, or define relationships.",
        duration: 4000,
      });
    }
    prevSelectedCountRef.current = selectedCount;
  }, [selectedCount, toast]);
}

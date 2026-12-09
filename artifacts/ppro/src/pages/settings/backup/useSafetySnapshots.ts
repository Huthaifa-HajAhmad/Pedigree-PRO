// Loads the safety snapshots kept before each restore, so the settings page can show the latest one.
import { useEffect, useState } from "react";
import { getSafetySnapshots, type SafetySnapshot } from "@workspace/api-client-react";

export function useSafetySnapshots() {
  const [snapshots, setSnapshots] = useState<SafetySnapshot[]>([]);

  const reload = async () => {
    try {
      const list = await getSafetySnapshots();
      setSnapshots(list || []);
    } catch {
      setSnapshots([]);
    }
  };

  useEffect(() => {
    reload();
  }, []);

  return { snapshots, reload };
}

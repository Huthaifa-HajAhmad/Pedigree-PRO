// The Settings page: a tab list on the left and the chosen section's panel on the right.
import { useState } from "react";
import { SettingsTabNav, type SettingsTabId } from "@/pages/settings/SettingsTabNav";
import { AppearanceTab } from "@/pages/settings/AppearanceTab";
import { CanvasTab } from "@/pages/settings/CanvasTab";
import { ToolbarTab } from "@/pages/settings/ToolbarTab";
import { SecurityTab } from "@/pages/settings/SecurityTab";

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingsTabId>("appearance");

  return (
    <div className="flex h-full">
      <SettingsTabNav activeTab={activeTab} onSelect={setActiveTab} />

      <div className="flex-1 overflow-y-auto">
        <div id="settings-panel" role="tabpanel" aria-labelledby={`settings-tab-${activeTab}`} className="max-w-2xl mx-auto px-6 py-6">
          {activeTab === "appearance" && <AppearanceTab />}
          {activeTab === "canvas" && <CanvasTab />}
          {activeTab === "toolbar" && <ToolbarTab />}
          {activeTab === "security" && <SecurityTab />}
        </div>
      </div>
    </div>
  );
}

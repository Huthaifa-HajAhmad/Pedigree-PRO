import type { PedigreeNode } from "@/features/pedigree-editor/canvas/types";
import { useConnectActions, type ConnectActionsInput } from "@/features/pedigree-editor/toolbar/groups/connect/use-connect-actions";
import { ConsanguinityButton, TwinButton, MoreConnectionsButton } from "@/features/pedigree-editor/toolbar/groups/connect/ConnectButtons";

interface ConnectGroupProps extends ConnectActionsInput {
  canvasNodes: PedigreeNode[];
  labelHidden?: boolean;
}

export function ConnectGroup({ labelHidden = false, ...input }: ConnectGroupProps) {
  const actions = useConnectActions(input);
  return (
    <div className="flex flex-col justify-between h-full border-r border-border flex-shrink-0 px-2 pt-2 pb-2 relative">
      <div className="flex-1 flex items-center gap-1">
        <ConsanguinityButton linkMode={input.linkMode} onClick={actions.onConsanguinity} />
        <TwinButton
          open={actions.showTwinDropdown}
          onOpenChange={actions.setShowTwinDropdown}
          twinSelectMode={input.twinSelectMode}
          candidateCount={input.twinCandidateIds.size}
          onClick={actions.onTwin}
          onPick={actions.onPickTwin}
        />
        <MoreConnectionsButton
          open={actions.showMoreDropdown}
          onOpenChange={actions.setShowMoreDropdown}
          linkMode={input.linkMode}
          onToggle={actions.toggleMore}
          onCouple={actions.onCouple}
          onParentChild={actions.onParentChild}
        />
      </div>

      {!labelHidden && <div className="text-[10px] text-muted-foreground uppercase tracking-wider text-center border-t border-border/40 pt-1">Connect</div>}
    </div>
  );
}

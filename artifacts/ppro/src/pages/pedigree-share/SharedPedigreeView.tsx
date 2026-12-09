import type { SharedPedigreeView as SharedPedigree } from "@workspace/api-client-react";
import { useShareImport } from "@/pages/pedigree-share/use-share-import";
import { parseCanvas } from "@/pages/pedigree-share/parse-canvas";
import { ShareHeader, ImportErrorBanner } from "@/pages/pedigree-share/ShareHeader";
import { ShareCanvasArea } from "@/pages/pedigree-share/ShareCanvasArea";
import { ShareLegend } from "@/pages/pedigree-share/ShareLegend";

/** The read-only view of a shared pedigree that loaded and decrypted correctly. */
export function SharedPedigreeView({ token, pedigree }: { token: string; pedigree: SharedPedigree }) {
  const share = useShareImport(token);
  const canvas = parseCanvas(pedigree.canvas_data);

  return (
    <div className="flex flex-col h-dvh overflow-hidden bg-background">
      <ShareHeader
        title={pedigree.title}
        updatedAt={pedigree.updated_at}
        isPending={share.isPending}
        onImport={share.importAndEdit}
      />

      {share.importError && (
        <ImportErrorBanner message={share.importError} onDismiss={share.dismissImportError} />
      )}

      <ShareCanvasArea canvas={canvas} notes={pedigree.notes} />

      <ShareLegend />
    </div>
  );
}

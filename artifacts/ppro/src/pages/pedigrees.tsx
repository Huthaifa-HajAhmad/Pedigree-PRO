// The Pedigrees page: the searchable list of family trees, with create, import, open and delete.
import { useSearch } from "wouter";
import { Dna, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImportDialog } from "@/components/ImportDialog";
import { PageHeader } from "@/components/shared/PageHeader";
import { SearchBar } from "@/components/shared/SearchBar";
import { ErrorDialog } from "@/components/shared/ErrorDialog";
import { usePedigreeTabs } from "@/hooks/use-pedigree-tabs";
import { usePedigreeList } from "@/pages/pedigrees/usePedigreeList";
import { usePedigreeCreate } from "@/pages/pedigrees/usePedigreeCreate";
import { usePedigreeDelete } from "@/pages/pedigrees/usePedigreeDelete";
import { CreatePedigreeDialog } from "@/pages/pedigrees/CreatePedigreeDialog";
import { PedigreesTable } from "@/pages/pedigrees/PedigreesTable";
import { PedigreeDeleteConfirm } from "@/pages/pedigrees/PedigreeDeleteConfirm";

export default function Pedigrees() {
  // The dashboard's quick actions link here with ?action=new or ?action=import.
  const startAction = new URLSearchParams(useSearch()).get("action");
  const { openTab, closeTab, pruneStaleTabs } = usePedigreeTabs();
  const list = usePedigreeList(pruneStaleTabs);
  const create = usePedigreeCreate(startAction === "new", openTab);
  const remove = usePedigreeDelete(closeTab);

  return (
    <section className="p-6">
      <PageHeader
        icon={Dna}
        title="Pedigrees"
        subtitle={list.isError ? "Family trees" : `${list.pedigrees?.length ?? 0} family trees`}
        actions={
          <div className="flex items-center gap-2">
            <ImportDialog startOpen={startAction === "import"}>
              <Button variant="outline" data-testid="button-import-pedigree">
                <Upload className="w-4 h-4" /> Import
              </Button>
            </ImportDialog>
            <CreatePedigreeDialog create={create} />
          </div>
        }
      />

      <SearchBar
        value={list.search}
        onChange={(e) => list.setSearch(e.target.value)}
        placeholder="Search pedigrees..."
        testId="input-search"
      />

      <PedigreesTable list={list} onOpen={openTab} onDelete={remove.requestDelete} />

      <PedigreeDeleteConfirm remove={remove} />

      <ErrorDialog
        open={create.errorDialog.open}
        onOpenChange={(open) => create.setErrorDialog({ ...create.errorDialog, open })}
        title={create.errorDialog.title}
        message={create.errorDialog.message}
        error={create.errorDialog.error}
        details={create.errorDialog.details}
      />
    </section>
  );
}

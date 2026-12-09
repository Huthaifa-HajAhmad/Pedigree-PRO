// The "New Pedigree" button and its creation dialog.
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormLayout } from "@/components/shared/FormLayout";
import { CreatePedigreeFields } from "@/pages/pedigrees/CreatePedigreeFields";
import type { usePedigreeCreate } from "@/pages/pedigrees/usePedigreeCreate";

export function CreatePedigreeDialog({ create }: { create: ReturnType<typeof usePedigreeCreate> }) {
  return (
    <FormLayout
      open={create.open}
      onOpenChange={create.setOpen}
      title="Create Pedigree"
      submitLabel="Create & Open Editor"
      form={create.form}
      onSubmit={create.onSubmit}
      isSubmitting={create.isSubmitting}
      trigger={
        <Button data-testid="button-new-pedigree">
          <Plus className="w-4 h-4" /> New Pedigree
        </Button>
      }
    >
      <CreatePedigreeFields form={create.form} patients={create.patients} />
    </FormLayout>
  );
}

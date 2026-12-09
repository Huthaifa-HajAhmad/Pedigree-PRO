// The Patients page: the searchable, sortable patient registry, with register, edit and delete.
import { useSearch } from "wouter";
import { Activity } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { SearchBar } from "@/components/shared/SearchBar";
import { ErrorDialog } from "@/components/shared/ErrorDialog";
import { usePatientList } from "@/pages/patients/usePatientList";
import { usePatientCreate } from "@/pages/patients/usePatientCreate";
import { usePatientEdit } from "@/pages/patients/usePatientEdit";
import { usePatientDelete } from "@/pages/patients/usePatientDelete";
import { CreatePatientDialog } from "@/pages/patients/CreatePatientDialog";
import { EditPatientDialog } from "@/pages/patients/EditPatientDialog";
import { PatientsTable } from "@/pages/patients/PatientsTable";
import { PatientDeleteConfirm } from "@/pages/patients/PatientDeleteConfirm";

export default function Patients() {
  // The dashboard's quick action links here with ?action=new.
  const startAction = new URLSearchParams(useSearch()).get("action");
  const list = usePatientList();
  const create = usePatientCreate(startAction === "new");
  const edit = usePatientEdit();
  const remove = usePatientDelete();

  return (
    <section className="p-6">
      <PageHeader
        icon={Activity}
        title="Patients"
        subtitle={list.isError ? "Patient registry" : `Patient registry — ${list.patients?.length ?? 0} records`}
        actions={<CreatePatientDialog create={create} />}
      />

      <SearchBar
        value={list.search}
        onChange={(e) => list.setSearch(e.target.value)}
        placeholder="Search by name..."
        testId="input-search-patients"
      />

      <PatientsTable list={list} onEdit={edit.openEdit} onDelete={remove.requestDelete} />

      <EditPatientDialog edit={edit} />

      <PatientDeleteConfirm remove={remove} />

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

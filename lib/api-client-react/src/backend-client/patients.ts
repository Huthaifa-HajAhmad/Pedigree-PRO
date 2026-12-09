/** Patient records: list, read, create, update and delete. */

import { apiCall, detectApiMode } from "../adapter";

export interface Patient {
  id: number;
  first_name: string;
  last_name: string;
  date_of_birth: string | null;
  sex: string | null;
  ethnicity: string | null;
  referral_reason: string | null;
  clinician_key: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreatePatientInput {
  first_name: string;
  last_name: string;
  date_of_birth?: string | null;
  sex?: string | null;
  ethnicity?: string | null;
  referral_reason?: string | null;
  clinician_key?: string | null;
}

export function listPatients(search?: string): Promise<Patient[]> {
  return apiCall<Patient[]>("list_patients", search ? { search } : undefined);
}

export function getPatient(id: number): Promise<Patient> {
  return apiCall<Patient>("get_patient", { id });
}

export function createPatient(input: CreatePatientInput): Promise<Patient> {
  const mode = detectApiMode();
  if (mode === "tauri") {
    return apiCall<Patient>("create_patient", { input } as unknown as Record<string, unknown>);
  }
  return apiCall<Patient>("create_patient", input as unknown as Record<string, unknown>);
}

export function updatePatient(id: number, input: Partial<CreatePatientInput>): Promise<Patient> {
  return apiCall<Patient>("update_patient", { id, input } as unknown as Record<string, unknown>);
}

export function deletePatient(id: number): Promise<void> {
  return apiCall<void>("delete_patient", { id });
}

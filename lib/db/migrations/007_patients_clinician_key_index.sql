-- Ensure clinician_key index exists on browser databases created before migration unification
CREATE INDEX IF NOT EXISTS idx_patients_clinician_key ON patients(clinician_key);

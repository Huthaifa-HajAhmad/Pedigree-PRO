// State for the error dialog shown when creating a patient or pedigree fails.
import { getBackendInitError } from "@workspace/api-client-react";

export interface CreateErrorDialog {
  open: boolean;
  title: string;
  message: string;
  error: Error | null;
  details: string;
}

export const CLOSED_CREATE_ERROR: CreateErrorDialog = { open: false, title: "", message: "", error: null, details: "" };

// If the backend never started, the dialog shows that start-up error instead of the request error.
export function failedCreateDialog(title: string, message: string, error: Error): CreateErrorDialog {
  const backendError = getBackendInitError();
  return {
    open: true,
    title,
    message,
    error: backendError || error,
    details: backendError
      ? `Backend initialization error: ${backendError.message}`
      : `Error: ${error.message || "An unexpected error occurred"}`,
  };
}

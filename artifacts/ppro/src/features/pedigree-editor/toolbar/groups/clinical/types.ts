/** Opens the app's shared "are you sure?" dialog. */
export type OpenConfirm = (title: string, message: string, onConfirm: () => void, confirmLabel?: string) => void;

export interface ValidationSummary {
  errorCount: number;
  warningCount: number;
}

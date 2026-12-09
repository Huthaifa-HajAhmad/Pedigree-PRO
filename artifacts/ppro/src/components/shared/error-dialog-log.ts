export interface ErrorLogInput {
  title: string;
  message?: string;
  error?: Error | null;
  details?: string;
}

/** Longest error text shown before the "Show full message" button appears. */
export const SHORT_MESSAGE_LENGTH = 200;

/** Text copied by "Copy Error Log". Sections with no content are left out. */
export function buildErrorLog(input: ErrorLogInput, timestamp: string, userAgent: string): string {
  const { title, message, error, details } = input;
  return [
    `Title: ${title}`,
    `Message: ${message || "Unknown error"}`,
    error ? `Error: ${error.message}` : "",
    error?.stack ? `Stack:\n${error.stack}` : "",
    details ? `Details:\n${details}` : "",
    `Timestamp: ${timestamp}`,
    `User Agent: ${userAgent}`,
  ].filter(Boolean).join("\n\n");
}

/** Cuts a long error message to the first 200 characters, followed by an ellipsis. */
export function shortenMessage(text: string): string {
  return text.length > SHORT_MESSAGE_LENGTH ? text.substring(0, SHORT_MESSAGE_LENGTH) + "…" : text;
}

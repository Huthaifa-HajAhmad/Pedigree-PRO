// Opens a share link in the mail app or a new tab; on the desktop app it goes through the system shell.
export function isTauriDesktop(): boolean {
  return typeof window !== "undefined" && ("__TAURI_INTERNALS__" in window || "__TAURI__" in window);
}

export async function emailShareLink(shareUrl: string, senderName: string): Promise<void> {
  const subject = encodeURIComponent(`${senderName} shared a pedigree with you — Pedigree PRO`);
  const body = encodeURIComponent(`View the shared pedigree:\n\n${shareUrl}\n\n— Sent via Pedigree PRO`);
  const url = `mailto:?subject=${subject}&body=${body}`;

  try {
    if (isTauriDesktop()) {
      const { open } = await import("@tauri-apps/plugin-shell");
      await open(url);
    } else {
      window.location.href = url;
    }
  } catch {
    window.location.href = url;
  }
}

export async function previewShareLink(shareUrl: string): Promise<void> {
  try {
    if (isTauriDesktop()) {
      const { open } = await import("@tauri-apps/plugin-shell");
      await open(shareUrl);
    } else {
      window.open(shareUrl, "_blank", "noopener,noreferrer");
    }
  } catch {
    window.open(shareUrl, "_blank", "noopener,noreferrer");
  }
}

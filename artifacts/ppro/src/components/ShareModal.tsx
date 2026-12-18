import { isTauriRuntime, useListProfiles, useSharePedigree } from "@workspace/api-client-react";
import { Shield, ShieldAlert } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActiveShareView } from "@/components/share/ActiveShareView";
import { ShareComposeView } from "@/components/share/ShareComposeView";
import {
  buildShareEmailUrl,
  getActiveShareStorageKey,
  loadActiveShare,
  openShareExternalUrl,
  removeActiveShare,
  saveActiveShare,
  validateRecipientPublicKey,
  type ActiveShareRecord,
} from "@/components/share/share-storage";
import { PedigreeSummaryPanel } from "@/components/shared/PedigreeSummaryPanel";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { PedigreeEdge, PedigreeNode } from "@/features/pedigree-editor/canvas/types";

export interface ShareModalProps {
  pedigreeId: number;
  pedigreeTitle: string;
  canvasNodes: PedigreeNode[];
  canvasEdges: PedigreeEdge[];
  onClose: () => void;
  backgroundSaveVersion?: (label: string) => Promise<void>;
}

export function ShareModal({
  pedigreeId,
  pedigreeTitle,
  canvasNodes,
  canvasEdges,
  onClose,
  backgroundSaveVersion,
}: ShareModalProps) {
  const [relayCopied, setRelayCopied] = useState(false);
  const [recipientKey, setRecipientKey] = useState("");
  const [shareData, setShareData] = useState<ActiveShareRecord | null>(null);
  const [isCreatingReplacement, setIsCreatingReplacement] = useState(false);
  const [myKeyCopied, setMyKeyCopied] = useState(false);
  const [generateCooldown, setGenerateCooldown] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const [revokeSuccess, setRevokeSuccess] = useState(false);
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isPreparingShare, setIsPreparingShare] = useState(false);

  const cooldownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const relayCopyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const myKeyCopyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const cooldownRef = cooldownTimerRef;
    const relayRef = relayCopyTimerRef;
    const myKeyRef = myKeyCopyTimerRef;
    return () => {
      if (cooldownRef.current !== null) clearTimeout(cooldownRef.current);
      if (relayRef.current !== null) clearTimeout(relayRef.current);
      if (myKeyRef.current !== null) clearTimeout(myKeyRef.current);
    };
  }, []);

  const activeShareStorageKey = getActiveShareStorageKey(pedigreeId);

  const shareMutation = useSharePedigree();
  const { reset: resetShareMutation } = shareMutation;
  const { data: profiles } = useListProfiles();
  const ownPublicKey = profiles?.[0]?.public_key;
  const senderName = profiles?.[0]?.display_name ?? "A colleague";

  // Reset per-pedigree state and restore any unexpired active share on pedigree switch.
  useEffect(() => {
    let cancelled = false;
    setShareData(null);
    setIsCreatingReplacement(false);
    setRecipientKey("");
    setRevokeSuccess(false);
    setRevokeError(null);
    setValidationError(null);
    setRelayCopied(false);
    setMyKeyCopied(false);
    setGenerateCooldown(false);
    if (cooldownTimerRef.current !== null) {
      clearTimeout(cooldownTimerRef.current);
      cooldownTimerRef.current = null;
    }
    resetShareMutation();

    void (async () => {
      const restored = await loadActiveShare(activeShareStorageKey);
      if (cancelled) return;
      setShareData(restored);
    })();
    return () => {
      cancelled = true;
    };
  }, [activeShareStorageKey, resetShareMutation]);

  const isEncrypted = Boolean(recipientKey.trim());
  const publicAppUrl = import.meta.env.VITE_PUBLIC_APP_URL ?? "https://pedigree-pro.pages.dev";

  const formattedDate = useMemo(
    () => new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }),
    [],
  );

  const handleRecipientKeyChange = (value: string) => {
    setRecipientKey(value);
    if (validationError) setValidationError(null);
    if (shareMutation.isError) shareMutation.reset();
  };

  const handleGenerateRelay = async () => {
    if (generateCooldown || isPreparingShare || shareMutation.isPending) return;

    const validation = validateRecipientPublicKey(recipientKey, ownPublicKey);
    if (!validation.ok) {
      setValidationError(validation.error);
      return;
    }
    setValidationError(null);

    setGenerateCooldown(true);
    setIsPreparingShare(true);
    if (cooldownTimerRef.current !== null) clearTimeout(cooldownTimerRef.current);
    cooldownTimerRef.current = setTimeout(() => {
      cooldownTimerRef.current = null;
      setGenerateCooldown(false);
    }, 2000);

    if (backgroundSaveVersion) {
      try {
        await backgroundSaveVersion("Auto-saved before Link Sharing");
      } catch {
        // Proceed with sharing even if the optional checkpoint fails.
      }
    }

    shareMutation.mutate(
      { pedigreeId, recipientKey: validation.key },
      {
        onSettled: () => {
          setIsPreparingShare(false);
        },
        onSuccess: (data: { share_token: string; share_url?: string; revoke_token?: string; expires_at?: string }) => {
          const shareUrl =
            data.share_url ||
            (isTauriRuntime()
              ? `${publicAppUrl}/share/${data.share_token}`
              : `${window.location.origin}${import.meta.env.BASE_URL.replace(/\/$/, "")}/share/${data.share_token}`);
          const expiresAt =
            data.expires_at ||
            (() => {
              const d = new Date();
              d.setDate(d.getDate() + 7);
              return d.toISOString();
            })();
          const activeShare: ActiveShareRecord = {
            token: data.share_token,
            shareUrl,
            revokeToken: data.revoke_token,
            expiresAt,
          };
          void saveActiveShare(activeShareStorageKey, activeShare);
          setShareData(activeShare);
          setIsCreatingReplacement(false);
          setRevokeSuccess(false);
          setRevokeError(null);
        },
      },
    );
  };

  const copyWithFeedback = async (
    value: string,
    setCopied: (v: boolean) => void,
    timerRef: React.MutableRefObject<ReturnType<typeof setTimeout> | null>,
  ) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      if (timerRef.current !== null) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        setCopied(false);
      }, 2000);
    } catch {
      /* clipboard not available */
    }
  };

  const handleRevoke = async () => {
    if (!shareData) return;
    setIsRevoking(true);
    setRevokeError(null);
    try {
      const { relayRevoke } = await import("@workspace/api-client-react");
      await relayRevoke(shareData.token, shareData.revokeToken);
      removeActiveShare(activeShareStorageKey);
      setShareData(null);
      setIsCreatingReplacement(false);
      setRevokeSuccess(true);
    } catch (err) {
      console.error("Revocation failed", err);
      setRevokeError("Unable to revoke share link. Check your network connection and try again.");
    } finally {
      setIsRevoking(false);
    }
  };

  const showingActiveShare = Boolean(shareData) && !isCreatingReplacement;
  const securityLabel = isEncrypted
    ? "Recipient-encrypted (Ed25519 sealed box) — only the matching profile key can decrypt"
    : "Zero-knowledge link (AES-256-GCM) — encrypted locally, key stays in URL fragment";

  const isShareBusy = isPreparingShare || shareMutation.isPending;

  return (
    <Dialog
      open={true}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isShareBusy) onClose();
      }}
    >
      <DialogContent
        onEscapeKeyDown={(e) => {
          if (isShareBusy) e.preventDefault();
        }}
        onPointerDownOutside={(e) => {
          if (isShareBusy) e.preventDefault();
        }}
        className="max-w-4xl p-0 gap-0 overflow-hidden flex flex-col md:flex-row h-[min(36rem,calc(100dvh-2rem))]"
      >
        <PedigreeSummaryPanel
          title={pedigreeTitle}
          subtitle={`Share session on ${formattedDate}`}
          nodes={canvasNodes}
          edges={canvasEdges}
          footerText="Encrypted locally before upload. Zero-knowledge relays keep clinical records confidential."
        />

        <div className="min-h-0 min-w-0 flex-1 flex flex-col">
          <div className="shrink-0 border-b border-border px-6 py-4 pr-12">
            <DialogTitle>Share & Collaborate</DialogTitle>
            <DialogDescription className="mt-0.5">
              Create an encrypted link via the zero-knowledge relay (expires after 7 days).
            </DialogDescription>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5 space-y-4">
            {!showingActiveShare && (
              <div className="inline-flex items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-1.5 text-xs text-foreground">
                {isEncrypted ? (
                  <Shield className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="w-3.5 h-3.5 text-muted-foreground shrink-0" aria-hidden="true" />
                )}
                <span>{securityLabel}</span>
              </div>
            )}

            {showingActiveShare && shareData ? (
              <ActiveShareView
                shareData={shareData}
                relayCopied={relayCopied}
                isRevoking={isRevoking}
                revokeError={revokeError}
                onCopyUrl={() => void copyWithFeedback(shareData.shareUrl, setRelayCopied, relayCopyTimerRef)}
                onEmail={() =>
                  void openShareExternalUrl(buildShareEmailUrl(senderName, shareData.shareUrl), "location")
                }
                onPreview={() => void openShareExternalUrl(shareData.shareUrl, "tab")}
                onRevoke={() => void handleRevoke()}
                onCreateAnother={() => {
                  setIsCreatingReplacement(true);
                  setRecipientKey("");
                  setValidationError(null);
                  shareMutation.reset();
                }}
              />
            ) : (
              <ShareComposeView
                recipientKey={recipientKey}
                onRecipientKeyChange={handleRecipientKeyChange}
                ownPublicKey={ownPublicKey}
                myKeyCopied={myKeyCopied}
                onCopyOwnKey={() =>
                  ownPublicKey ? void copyWithFeedback(ownPublicKey, setMyKeyCopied, myKeyCopyTimerRef) : undefined
                }
                validationError={validationError}
                revokeSuccess={revokeSuccess}
                isGenerating={shareMutation.isPending}
                generateCooldown={generateCooldown}
                mutationError={shareMutation.isError ? (shareMutation.error?.message ?? "Sharing failed.") : null}
                hasActiveShare={Boolean(shareData)}
                onBackToActiveShare={() => {
                  setIsCreatingReplacement(false);
                  setValidationError(null);
                  shareMutation.reset();
                }}
                onGenerate={() => void handleGenerateRelay()}
              />
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

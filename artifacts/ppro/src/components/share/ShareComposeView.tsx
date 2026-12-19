import { useCreateShareLink } from "@workspace/api-client-react";
import { Key, Link2, Loader2 } from "lucide-react";
import { useId, useState } from "react";
import { OwnSharingKey } from "./OwnSharingKey";
import { ShareFailureNotice } from "./ShareFailureNotice";
import type { ShareLinkRecord } from "./share-storage";
import { shareAppUrl, validateRecipientPublicKey } from "./share-utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/ui/select-field";

const EXPIRY_OPTIONS = [
  { value: "1", label: "1 hour" },
  { value: "24", label: "1 day" },
  { value: "168", label: "7 days" },
  { value: "720", label: "30 days" },
] as const;
const DEFAULT_EXPIRY_HOURS = "168";

interface ShareComposeViewProps {
  pedigreeId: number;
  sender: { key: string; name?: string };
  /** Saves a checkpoint of the chart first, so the link holds what is on screen. */
  onBeforeShare: () => Promise<void>;
  onCreated: (link: ShareLinkRecord) => void;
  onExportFile: (password?: string) => void;
  onBusyChange: (busy: boolean) => void;
}

export function ShareComposeView({
  pedigreeId,
  sender,
  onBeforeShare,
  onCreated,
  onExportFile,
  onBusyChange,
}: ShareComposeViewProps) {
  const id = useId();
  const createLink = useCreateShareLink();
  const [recipientKey, setRecipientKey] = useState("");
  const [keyError, setKeyError] = useState<string | null>(null);
  const [expiryHours, setExpiryHours] = useState(DEFAULT_EXPIRY_HOURS);
  const [includeVersions, setIncludeVersions] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const changeBusy = (busy: boolean) => {
    setIsBusy(busy);
    onBusyChange(busy);
  };

  const handleCreate = async () => {
    const recipient = validateRecipientPublicKey(recipientKey, sender.key);
    setKeyError(recipient.ok ? null : recipient.error);
    if (!recipient.ok || isBusy) return;

    changeBusy(true);
    await onBeforeShare();
    createLink.mutate(
      {
        pedigreeId,
        recipientKey: recipient.key,
        sender,
        includeVersions,
        ttlHours: Number(expiryHours),
        appUrl: shareAppUrl(),
      },
      {
        onSettled: () => changeBusy(false),
        onSuccess: (link) =>
          onCreated({ ...link, createdAt: new Date().toISOString(), recipientKey: recipient.key || undefined }),
      },
    );
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void handleCreate();
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor={`${id}-key`} className="text-xs flex items-center gap-1.5">
          <Key className="w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
          Recipient&rsquo;s sharing key (optional)
        </Label>
        <Input
          id={`${id}-key`}
          value={recipientKey}
          onChange={(e) => {
            setRecipientKey(e.target.value);
            setKeyError(null);
          }}
          placeholder="Paste your colleague's key…"
          autoComplete="off"
          aria-invalid={Boolean(keyError)}
          aria-describedby={`${id}-key-hint`}
          className="font-mono text-xs"
        />
        <p
          id={`${id}-key-hint`}
          role={keyError ? "alert" : undefined}
          className={`text-[11px] leading-relaxed ${keyError ? "text-destructive" : "text-muted-foreground"}`}
        >
          {keyError ??
            (recipientKey.trim()
              ? "Only the person who owns this key can open the link."
              : "Without a key, anyone who has the link can open it.")}
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${id}-expiry`} className="text-xs">
          Link expires after
        </Label>
        <SelectField
          id={`${id}-expiry`}
          value={expiryHours}
          onValueChange={setExpiryHours}
          options={EXPIRY_OPTIONS}
          className="sm:w-48"
        />
      </div>

      <label className="flex items-start gap-2.5 text-xs cursor-pointer">
        <input
          type="checkbox"
          checked={includeVersions}
          onChange={(e) => setIncludeVersions(e.target.checked)}
          className="mt-0.5 w-4 h-4 rounded border-border accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
        />
        <span className="space-y-0.5">
          <span className="block font-medium text-foreground">Include earlier versions</span>
          <span className="block text-[11px] leading-relaxed text-muted-foreground">
            They can hold names or notes you have since removed. Leave this off to share only the current chart.
          </span>
        </span>
      </label>

      {createLink.isError && !isBusy && (
        <ShareFailureNotice message={createLink.error.message} onExportFile={onExportFile} />
      )}

      <Button type="submit" disabled={isBusy} className="w-full">
        {isBusy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Link2 aria-hidden="true" />}
        {isBusy ? "Creating link…" : "Create link"}
      </Button>
      {sender.name && (
        <p className="text-[11px] leading-relaxed text-muted-foreground">
          The recipient sees your name, {sender.name}, with the pedigree.
        </p>
      )}

      {sender.key && <OwnSharingKey publicKey={sender.key} />}
    </form>
  );
}

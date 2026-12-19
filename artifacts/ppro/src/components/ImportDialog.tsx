import { useQueryClient } from "@tanstack/react-query";
import {
  useCreatePedigree,
  useListPatients,
  useListProfiles,
  queryKeys,
  getProfilePrivateKey,
  validatePproExport,
} from "@workspace/api-client-react";
import { signData, computeHash, getPublicKeyFromPrivate } from "@workspace/crypto";
import { Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { ImportingStep } from "@/components/steps/ImportingStep";
import { PreviewStep } from "@/components/steps/PreviewStep";
import { UnlockStep } from "@/components/steps/UnlockStep";
import { UploadStep } from "@/components/steps/UploadStep";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { usePedigreeTabs } from "@/hooks/use-pedigree-tabs";
import { recordDiagnostic } from "@/lib/diagnostics";
import { parseFile, type ParseResult } from "@/lib/import-pedigree";
import { isProtectedPpro, unlockPpro } from "@/lib/ppro-password";

interface Props {
  children: React.ReactNode;
}

type Step = "upload" | "unlock" | "preview" | "importing";
type ImportMode = "ped" | "ppro";

export function ImportDialog({ children }: Props) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("upload");
  const [result, setResult] = useState<ParseResult | null>(null);
  /** A protected .ppro file that still needs its password. */
  const [lockedFile, setLockedFile] = useState<unknown>(null);
  const [filename, setFilename] = useState("");
  const [title, setTitle] = useState("");
  const [patientId, setPatientId] = useState<string>("");
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>("ped");
  const fileRef = useRef<HTMLInputElement>(null);
  const isOpenRef = useRef(false);
  const sessionIdRef = useRef(0);

  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { data: patients } = useListPatients();
  const { data: profiles } = useListProfiles();
  const createPedigree = useCreatePedigree();
  const { openTab } = usePedigreeTabs();

  useEffect(() => {
    isOpenRef.current = open;
  }, [open]);

  useEffect(() => {
    return () => {
      isOpenRef.current = false;
      sessionIdRef.current += 1;
    };
  }, []);

  const reset = () => {
    setStep("upload");
    setResult(null);
    setLockedFile(null);
    setFilename("");
    setTitle("");
    setPatientId("");
    setError(null);
    setDragOver(false);
    setImportMode("ped");
  };

  const handleClose = (v: boolean) => {
    isOpenRef.current = v;
    if (!v) {
      sessionIdRef.current += 1;
      reset();
    }
    setOpen(v);
  };

  const detectImportMode = (file: File): ImportMode => {
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (ext === "ppro") return "ppro";
    return "ped";
  };

  const showPpro = (parsed: unknown, name: string) => {
    const { pedigree } = validatePproExport(parsed);
    const canvasData = (pedigree?.canvas_data as any) || { nodes: [], edges: [], annotations: [] };
    const suggestedTitle = pedigree?.title || name.replace(".ppro", "");
    setResult({ canvasData, familyIds: [], warnings: [], suggestedTitle });
    recordDiagnostic("import_parsed", { isPpro: true, nodeCount: canvasData.nodes?.length ?? 0 });
    setTitle(suggestedTitle);
    setStep("preview");
  };

  const handleUnlock = async (password: string) => {
    const sessionId = sessionIdRef.current;
    const content = await unlockPpro(lockedFile, password);
    if (!isOpenRef.current || sessionIdRef.current !== sessionId) return;
    showPpro(JSON.parse(content), filename);
    setLockedFile(null);
  };

  const processFile = (file: File) => {
    const sessionId = sessionIdRef.current;
    setError(null);
    const mode = detectImportMode(file);
    setImportMode(mode);

    if (mode === "ppro") {
      if (file.size > 20 * 1024 * 1024) {
        setError("File too large (max 20 MB for .ppro exports).");
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        if (!isOpenRef.current || sessionIdRef.current !== sessionId) return;
        const content = e.target?.result as string;
        try {
          const parsed = JSON.parse(content);
          setFilename(file.name);
          if (isProtectedPpro(parsed)) {
            setLockedFile(parsed);
            setStep("unlock");
          } else {
            showPpro(parsed, file.name);
          }
        } catch (err) {
          setError(`Invalid .ppro file: ${err instanceof Error ? err.message : String(err)}`);
        }
      };
      reader.onerror = () => {
        if (!isOpenRef.current || sessionIdRef.current !== sessionId) return;
        setError("Failed to read file.");
      };
      reader.readAsText(file, "UTF-8");
      return;
    }

    const validExts = ["ped", "hap", "tfam", "hp", "csv", "tsv", "txt", "utf8"];
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!validExts.includes(ext)) {
      setError(`Unsupported file type ".${ext}". Accepted: .ppro, .ped, .hap, .tfam, .hp, .csv, .tsv, .txt, .utf8`);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("File too large (max 5 MB for text pedigree files).");
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      if (!isOpenRef.current || sessionIdRef.current !== sessionId) return;
      const content = e.target?.result as string;
      try {
        const parsed = parseFile(content, file.name);
        recordDiagnostic("import_parsed", {
          isPpro: false,
          nodeCount: parsed.canvasData.nodes.length,
          edgeCount: parsed.canvasData.edges.length,
        });
        setResult(parsed);
        setFilename(file.name);
        setTitle(parsed.suggestedTitle);
        setStep("preview");
      } catch (err) {
        setError(`Parse error: ${err instanceof Error ? err.message : String(err)}`);
      }
    };
    reader.onerror = () => {
      if (!isOpenRef.current || sessionIdRef.current !== sessionId) return;
      setError("Failed to read file.");
    };
    reader.readAsText(file, "UTF-8");
  };

  const handleBack = () => {
    setStep("upload");
    setResult(null);
    setLockedFile(null);
    setError(null);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) processFile(file);
  };

  const handleImport = async () => {
    if (!result || !title.trim() || step === "importing") return;
    const sessionId = sessionIdRef.current;
    setError(null);
    setStep("importing");

    let canvasData: string;
    let canvasHash: string;
    let creatorKey: string;
    let creatorSignature: string | null;

    try {
      canvasData = JSON.stringify(result.canvasData);
      canvasHash = computeHash(canvasData);
      const activeProfile = profiles?.[0];
      const privateKey = activeProfile ? await getProfilePrivateKey(activeProfile.id) : null;
      if (!isOpenRef.current || sessionIdRef.current !== sessionId) return;
      creatorKey = activeProfile?.public_key ?? (privateKey ? await getPublicKeyFromPrivate(privateKey) : "");
      if (!isOpenRef.current || sessionIdRef.current !== sessionId) return;
      creatorSignature = privateKey ? await signData(canvasHash, privateKey) : null;
      if (!isOpenRef.current || sessionIdRef.current !== sessionId) return;
    } catch (err) {
      if (!isOpenRef.current || sessionIdRef.current !== sessionId) return;
      setError(err instanceof Error ? err.message : "Failed to prepare pedigree signature.");
      setStep("preview");
      return;
    }

    createPedigree.mutate(
      {
        title: title.trim(),
        patient_id: patientId ? parseInt(patientId, 10) : undefined,
        notes:
          `Imported from ${filename}. ${result.warnings.length > 0 ? "Warnings: " + result.warnings.join("; ") : ""}`.trim() ||
          undefined,
        canvas_data: canvasData,
        canvas_hash: canvasHash,
        creator_key: creatorKey,
        creator_signature: creatorSignature,
      },
      {
        onSuccess: (pedigree) => {
          void queryClient.invalidateQueries({ queryKey: queryKeys.pedigrees });
          if (!isOpenRef.current || sessionIdRef.current !== sessionId) return;
          recordDiagnostic("import_completed", {
            hasPatient: Boolean(patientId),
            nodeCount: result.canvasData.nodes.length,
            edgeCount: result.canvasData.edges.length,
          });
          openTab(pedigree.id, pedigree.title);
          isOpenRef.current = false;
          setOpen(false);
          reset();
          navigate(`/pedigrees/${pedigree.id}`);
        },
        onError: (err) => {
          if (!isOpenRef.current || sessionIdRef.current !== sessionId) return;
          setError(err instanceof Error ? err.message : "Failed to create pedigree.");
          setStep("preview");
        },
      },
    );
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && step === "importing") return;
        handleClose(nextOpen);
      }}
    >
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent
        className="max-w-lg"
        onEscapeKeyDown={(e) => {
          if (step === "importing") e.preventDefault();
        }}
        onPointerDownOutside={(e) => {
          if (step === "importing") e.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Upload className="w-4 h-4 text-primary" aria-hidden="true" />
            <span>Import pedigree</span>
          </DialogTitle>
          <DialogDescription>
            Upload a signed .ppro export or a standard pedigree data file to create a family tree.
          </DialogDescription>
        </DialogHeader>

        {step === "upload" && (
          <UploadStep
            dragOver={dragOver}
            setDragOver={setDragOver}
            fileRef={fileRef}
            handleFileInput={handleFileInput}
            handleDrop={handleDrop}
            onCancel={() => handleClose(false)}
            error={error}
          />
        )}

        {step === "unlock" && <UnlockStep filename={filename} onUnlock={handleUnlock} onBack={handleBack} />}

        {step === "preview" && result && (
          <PreviewStep
            importMode={importMode}
            filename={filename}
            title={title}
            setTitle={setTitle}
            patientId={patientId}
            setPatientId={setPatientId}
            result={result}
            error={error}
            patients={patients}
            onBack={handleBack}
            onImport={handleImport}
          />
        )}

        {step === "importing" && <ImportingStep importMode={importMode} />}
      </DialogContent>
    </Dialog>
  );
}

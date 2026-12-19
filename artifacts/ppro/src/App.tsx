import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useListProfiles } from "@workspace/api-client-react";
import { Loader2, RotateCw } from "lucide-react";
import { Suspense, lazy, useEffect } from "react";
import { Switch, Route, Router as WouterRouter, useRoute } from "wouter";
import { Layout } from "@/components/Layout";
import { AutoLockModal } from "@/components/shared/AutoLockModal";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CanvasConfigProvider } from "@/features/pedigree-editor/context/CanvasConfigContext";
import { useFirstRunGate } from "@/hooks/use-first-run-gate";
import { useInactivityAutoLock } from "@/hooks/use-inactivity-autolock";
import { FontProvider } from "@/lib/font";
import { detectRuntime } from "@/lib/runtime";
import { ThemeProvider } from "@/lib/theme";

const NotFound = lazy(() => import("@/pages/not-found"));
const Dashboard = lazy(() => import("@/pages/dashboard"));
const Patients = lazy(() => import("@/pages/patients"));
const PatientDetail = lazy(() => import("@/pages/patient-detail"));
const Pedigrees = lazy(() => import("@/pages/pedigrees"));
const PedigreeCanvas = lazy(() => import("@/pages/pedigree-canvas"));
const PedigreeShare = lazy(() => import("@/pages/pedigree-share"));
const Colleagues = lazy(() => import("@/pages/colleagues"));
const Invite = lazy(() => import("@/pages/invite"));
const Profiles = lazy(() => import("@/pages/profiles"));
const Settings = lazy(() => import("@/pages/settings"));
const About = lazy(() => import("@/pages/about"));
const WhatsNew = lazy(() => import("@/pages/whats-new"));
const Onboarding = lazy(() => import("@/components/Onboarding"));

const SHARE_PATH = "/share/:token";

function PageLoader() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-3 bg-background">
      <Loader2 className="w-8 h-8 text-primary animate-spin" />
      <div className="text-sm text-muted-foreground">Loading…</div>
    </div>
  );
}

function StartupError({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background p-6">
      <div role="alert" className="max-w-sm text-center">
        <h1 className="text-lg font-semibold tracking-tight text-foreground">
          Pedigree PRO couldn&rsquo;t open its local data
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Nothing was changed. Try again, and restart the app if it keeps happening.
        </p>
        <Button type="button" className="mt-6 h-11 gap-2" onClick={onRetry}>
          <RotateCw className="h-4 w-4" aria-hidden="true" />
          Try again
        </Button>
      </div>
    </main>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000, refetchOnWindowFocus: false },
  },
});

function Router() {
  const gate = useFirstRunGate(useListProfiles());
  const [isShareLink] = useRoute(SHARE_PATH);

  // In Tauri desktop mode, add a top border to visually separate the native
  // title bar from the web toolbar / ribbon. This prevents the title bar
  // from visually blending into the app chrome on Windows.
  const isTauri = detectRuntime() === "desktop";

  // Anyone with a share link can look at it. Only saving it needs a profile, and
  // the share page asks for one at that point.
  if (isShareLink) {
    return (
      <Suspense fallback={<PageLoader />}>
        <Route path={SHARE_PATH} component={PedigreeShare} />
      </Suspense>
    );
  }

  if (gate.view === "loading") {
    return <PageLoader />;
  }

  if (gate.view === "error") {
    return <StartupError onRetry={gate.retry} />;
  }

  if (gate.view === "setup") {
    // Setup renders outside the router, so the URL the clinician opened is still
    // there when they choose "Open workspace".
    return (
      <>
        {isTauri && (
          <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-50 h-px bg-border/60" />
        )}
        <Suspense fallback={<PageLoader />}>
          <Onboarding onCreated={gate.onCreated} onComplete={gate.onComplete} />
        </Suspense>
      </>
    );
  }

  return (
    <>
      {isTauri && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-50 h-px bg-border/60" />
      )}
      <Suspense fallback={<PageLoader />}>
        <Switch>
          <Route path="/pedigrees/:id" component={PedigreeCanvas} />
          <Route>
            <Layout>
              <Switch>
                <Route path="/" component={Dashboard} />
                <Route path="/patients" component={Patients} />
                <Route path="/patients/:id" component={PatientDetail} />
                <Route path="/pedigrees" component={Pedigrees} />
                <Route path="/colleagues" component={Colleagues} />
                <Route path="/invite/:token" component={Invite} />
                <Route path="/profiles" component={Profiles} />
                <Route path="/settings" component={Settings} />
                <Route path="/whats-new" component={WhatsNew} />
                <Route path="/about" component={About} />
                <Route component={NotFound} />
              </Switch>
            </Layout>
          </Route>
        </Switch>
      </Suspense>
    </>
  );
}

function App() {
  const { isLocked, unlock } = useInactivityAutoLock();

  useEffect(() => {
    const preventZoom = (e: WheelEvent) => {
      if (e.ctrlKey) {
        e.preventDefault();
      }
    };
    document.addEventListener("wheel", preventZoom, { passive: false });
    return () => {
      document.removeEventListener("wheel", preventZoom);
    };
  }, []);

  return (
    <ErrorBoundary>
      <ThemeProvider>
        <FontProvider>
          <CanvasConfigProvider>
            <QueryClientProvider client={queryClient}>
              <TooltipProvider>
                <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
                  <Router />
                </WouterRouter>
                <AutoLockModal isOpen={isLocked} onUnlock={unlock} />
                <Toaster />
              </TooltipProvider>
            </QueryClientProvider>
          </CanvasConfigProvider>
        </FontProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;

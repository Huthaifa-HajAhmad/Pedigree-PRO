import { Dna } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <section className="min-h-dvh w-full flex items-center justify-center bg-background">
      <div className="text-center space-y-4">
        <div className="flex items-center justify-center gap-3 mb-6">
          <Dna className="w-7 h-7 text-foreground" />
          <span className="text-2xl font-semibold tracking-tight text-foreground">Pedigree PRO</span>
        </div>
        <h1 className="text-6xl font-semibold tracking-tight text-muted-foreground">404</h1>
        <p className="text-sm text-muted-foreground ">Page Not Found</p>
        <Link href="/">
          <Button data-testid="button-go-home" className="mt-6">
            Return to Dashboard
          </Button>
        </Link>
      </div>
    </section>
  );
}

import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Voltar atrás: botão redondo com o nome da página para onde se volta. Vai sempre nas `actions` do AppShell, ou seja,
 * na faixa do topo. Qualquer página nova com «voltar» usa este.
 */
export function BackButton({ label, onClick, testId, className }: { label: string; onClick: () => void; testId: string; className?: string }) {
  return (
    <Button type="button" variant="outline" size="sm" className={cn("h-10 gap-1.5 rounded-full bg-card px-4 font-semibold pointer-coarse:min-h-11", className)} onClick={onClick} data-testid={testId}>
      <ArrowLeft className="h-4 w-4" aria-hidden />{label}
    </Button>
  );
}

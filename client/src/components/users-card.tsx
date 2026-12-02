import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { SectionCard } from "@/components/kpi";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { errMsg } from "@/components/catalogs";

type Person = { id: number; email: string; role: string; active: boolean; createdAt: string; lastLoginAt: string };
type Status = { accounts?: { signedIn?: boolean; role?: string } };

const day = (iso: string) => (iso ? new Date(iso).toLocaleDateString("pt-PT") : "nunca");

/**
 * Pessoas com acesso (só o dono). Cada pessoa tem a sua própria base de dados: não vê os dados de mais ninguém e mais
 * ninguém vê os dela. O dono cria a conta com uma palavra-passe inicial, que a pessoa pode mudar depois.
 */
export function UsersCard() {
  const status = useQuery<Status>({ queryKey: ["/api/auth/status"], staleTime: 0 });
  const owner = status.data?.accounts?.role === "owner";
  const list = useQuery<{ users: Person[] }>({ queryKey: ["/api/users"], enabled: owner, staleTime: 0 });
  const qc = useQueryClient();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [resetFor, setResetFor] = useState<number | null>(null);
  const [resetPw, setResetPw] = useState("");

  if (!owner) return null;
  const people = (list.data?.users ?? []).filter((u) => u.role !== "owner");

  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError("");
    try {
      await fn();
      toast({ title: done });
      await qc.invalidateQueries({ queryKey: ["/api/users"] });
      return true;
    } catch (e) {
      setError(errMsg(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return setError("Indica o email da pessoa.");
    if (password.length < 12) return setError("A palavra-passe inicial precisa de pelo menos 12 caracteres.");
    if (await run(() => apiRequest("POST", "/api/users", { email, password }), "Pessoa criada. Dá-lhe o email e a palavra-passe inicial.")) {
      setEmail("");
      setPassword("");
    }
  };

  return (
    <SectionCard title="Pessoas" description="Quem mais pode entrar, cada uma com os seus próprios dados">
      <div className="space-y-4" data-testid="users-card">
        <div className="flex items-start gap-3 rounded-md border border-border bg-muted/40 p-3">
          <Users className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <p className="text-xs leading-relaxed text-muted-foreground">
            Cada pessoa entra com o seu email e começa com a app vazia. Não vê os teus dados e tu não vês os dela. Desativar fecha as sessões dela e guarda os dados; podes ativá-la outra vez.
          </p>
        </div>

        {people.length > 0 && (
          <ul className="divide-y divide-border rounded-md border border-border" data-testid="list-people">
            {people.map((u) => (
              <li key={u.id} className="space-y-2 p-3" data-testid={`person-${u.id}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{u.email}</p>
                    <p className="text-xs text-muted-foreground">Última entrada: {day(u.lastLoginAt)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={u.active ? "secondary" : "outline"}>{u.active ? "Ativa" : "Desativada"}</Badge>
                    <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => { setResetFor(resetFor === u.id ? null : u.id); setResetPw(""); setError(""); }} data-testid={`button-reset-${u.id}`}>
                      Nova palavra-passe
                    </Button>
                    <Button type="button" size="sm" variant="outline" disabled={busy} data-testid={`button-active-${u.id}`}
                      onClick={() => run(() => apiRequest("POST", `/api/users/${u.id}/active`, { active: !u.active }), u.active ? "Pessoa desativada." : "Pessoa ativada.")}>
                      {u.active ? "Desativar" : "Ativar"}
                    </Button>
                  </div>
                </div>
                {resetFor === u.id && (
                  <form className="flex flex-wrap items-end gap-2" onSubmit={async (e) => {
                    e.preventDefault();
                    if (await run(() => apiRequest("POST", `/api/users/${u.id}/password`, { password: resetPw }), "Palavra-passe definida. As sessões dessa pessoa foram fechadas.")) setResetFor(null);
                  }}>
                    <div className="min-w-[14rem] flex-1 space-y-1.5">
                      <Label htmlFor={`pw-${u.id}`}>Palavra-passe nova (12 ou mais caracteres)</Label>
                      <Input id={`pw-${u.id}`} type="password" autoComplete="new-password" value={resetPw} onChange={(e) => setResetPw(e.target.value)} data-testid={`input-reset-${u.id}`} />
                    </div>
                    <Button type="submit" size="sm" disabled={busy || resetPw.length < 12} data-testid={`button-reset-save-${u.id}`}>Guardar</Button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
        {list.isSuccess && people.length === 0 && <p className="text-sm text-muted-foreground" data-testid="text-no-people">Ainda não há mais ninguém. Só tu tens acesso.</p>}

        <form onSubmit={add} className="space-y-3 border-t border-border pt-4">
          <p className="text-sm font-medium">Acrescentar uma pessoa</p>
          <div className="space-y-1.5"><Label htmlFor="pessoa-email">Email</Label><Input id="pessoa-email" type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} data-testid="input-person-email" /></div>
          <div className="space-y-1.5"><Label htmlFor="pessoa-pw">Palavra-passe inicial (12 ou mais caracteres)</Label><Input id="pessoa-pw" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} data-testid="input-person-password" /></div>
          {error && <p className="text-sm text-destructive" role="alert" data-testid="text-people-error">{error}</p>}
          <Button type="submit" disabled={busy} data-testid="button-add-person">Criar a conta da pessoa</Button>
        </form>
      </div>
    </SectionCard>
  );
}

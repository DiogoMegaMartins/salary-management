import { Plus } from "lucide-react";
import { categoryKey } from "@shared/calc";
import { SearchPicker, recentFirst } from "@/components/search-picker";
import { errMsg } from "@/components/catalogs";
import { useToast } from "@/hooks/use-toast";
import { useAppState, useSave } from "@/lib/app";
import { categoryLook } from "@/lib/category-icons";
import { tr } from "@/i18n/core";

/** Escolher a categoria de um movimento, ou criar uma nova sem sair da janela. */
export function CategoryPicker({ value, onChange, testId }: { value: string; onChange: (name: string) => void; testId: string }) {
  const { data } = useAppState();
  const save = useSave();
  const { toast } = useToast();
  const names = (data?.categories ?? []).filter((c) => c.active).map((c) => c.name);
  const byKey = new Map(names.map((n) => [categoryKey(n), n]));
  return (
    <SearchPicker
      label={tr("yoy.categoria")} testId={testId} value={value} onChange={onChange}
      placeholder={tr("picker.procurar_categoria")}
      options={names.map((n) => ({ value: n, label: n, Icon: categoryLook(n).Icon }))}
      recent={recentFirst((data?.transactions ?? []).filter((t) => t.type === "expense"), (t) => byKey.get(categoryKey(t.category)) ?? "")}
      create={(name, close) => (
        <button type="button" data-testid={`${testId}-create`} className="flex min-h-10 w-full items-center gap-2 rounded-md px-2.5 text-left text-sm font-semibold hover:bg-muted pointer-coarse:min-h-11"
          onClick={() => {
            onChange(name);
            close();
            save.createCategory.mutate({ name, monthlyBudget: 0, essential: 0 }, { onError: (e: unknown) => toast({ title: tr("catalogs.nao_foi_possivel_criar"), description: errMsg(e), variant: "destructive" }) });
          }}>
          <Plus className="size-4 shrink-0" aria-hidden="true" />{tr("picker.criar", { nome: name })}
        </button>
      )}
    />
  );
}

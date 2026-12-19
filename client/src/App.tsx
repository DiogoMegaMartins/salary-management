import { lazy, Suspense } from "react";
import { Switch, Route, Router, Redirect } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { FiltersProvider } from "@/lib/app";
import { AppearanceProvider, AppearanceSync } from "@/lib/appearance";
import { LanguageBoundary, LanguageProvider, LanguageSync } from "@/i18n";
import NotFound from "@/pages/not-found";
// cada ecrã é um ficheiro à parte, descarregado só quando se abre (o SW pré-guarda-os todos para uso offline)
const Dashboard = lazy(() => import("@/pages/dashboard"));
const Months = lazy(() => import("@/pages/months"));
const Portfolio = lazy(() => import("@/pages/portfolio"));
const DivisionPage = lazy(() => import("@/pages/division"));
const BudgetPage = lazy(() => import("@/pages/budget"));
const ExpensesPage = lazy(() => import("@/pages/expenses"));
const OrganizePage = lazy(() => import("@/pages/organize"));
const RedirectDividir = lazy(() => import("@/pages/redirect-dividir"));
const DataPage = lazy(() => import("@/pages/data"));
const HelpPage = lazy(() => import("@/pages/help"));
const PeriodMovementsPage = lazy(() => import("@/pages/movimentos-periodo"));
const GoalDetailPage = lazy(() => import("@/pages/goal-detail"));
import { useFeatures } from "@/lib/features";
import type { FeatureKey } from "@shared/features";
import { AssistantFab } from "@/components/assistant/assistant-fab";
import { Onboarding } from "@/components/onboarding";
import { AccessGate } from "@/components/lock-screen";

/** Ecrã que só existe com a funcionalidade ligada; desligada, volta ao Painel. */
function FeatureRoute({ feature, anyOf, component: C }: { feature?: FeatureKey; anyOf?: FeatureKey[]; component: React.ComponentType }) {
  const features = useFeatures();
  const on = anyOf ? anyOf.some((k) => features[k]) : feature ? features[feature] : true;
  return on ? <C /> : <Redirect to="/" replace />;
}

function AppRouter() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/meses" component={Months} />
      <Route path="/divisao/:mes?" component={DivisionPage} />
      <Route path="/despesas" component={ExpensesPage} />
      <Route path="/organizar/:secao?" component={OrganizePage} />
      <Route path="/fecho">{() => <RedirectDividir tab="fecho" />}</Route>
      <Route path="/parcelas">{() => <FeatureRoute feature="parcelas" component={() => <RedirectDividir tab="parcelas" />} />}</Route>
      <Route path="/carteira">{() => <FeatureRoute feature="plataformas" component={Portfolio} />}</Route>
      <Route path="/orcamento" component={BudgetPage} />
      <Route path="/dados" component={DataPage} />
      <Route path="/movimentos/:tipo" component={PeriodMovementsPage} />
      <Route path="/meta/:id" component={GoalDetailPage} />
      <Route path="/ajuda/:slug" component={HelpPage} />
      <Route path="/ajuda" component={HelpPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppearanceProvider>
       <LanguageProvider>
        <FiltersProvider>
          <Toaster />
          <AccessGate>
            <AppearanceSync />
            <LanguageSync />
            <LanguageBoundary>
            <Onboarding />
            <Router hook={useHashLocation}>
              <Suspense fallback={<div className="p-6 text-sm text-muted-foreground" role="status">A carregar…</div>}>
                <AppRouter />
              </Suspense>
              <AssistantFab />
            </Router>
            </LanguageBoundary>
          </AccessGate>
        </FiltersProvider>
       </LanguageProvider>
      </AppearanceProvider>
    </QueryClientProvider>
  );
}

export default App;

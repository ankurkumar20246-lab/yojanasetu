import { lazy, type ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { IntakePage } from "./pages/IntakePage";
import { OnboardingPage } from "./pages/OnboardingPage";
import { AppProvider } from "./state/AppContext";
import { SyncProvider } from "./state/SyncContext";

// Secondary routes stay out of the initial entry chunk and load on demand.
// Each page module is imported only when its route is first visited.
const ResultsPage = lazy(() =>
  import("./pages/ResultsPage").then((module) => ({ default: module.ResultsPage })),
);
const ChecklistPage = lazy(() =>
  import("./pages/ChecklistPage").then((module) => ({ default: module.ChecklistPage })),
);
const SchemeDetailPage = lazy(() =>
  import("./pages/SchemeDetailPage").then((module) => ({ default: module.SchemeDetailPage })),
);
const AskPage = lazy(() =>
  import("./pages/AskPage").then((module) => ({ default: module.AskPage })),
);
const HelpPage = lazy(() =>
  import("./pages/HelpPage").then((module) => ({ default: module.HelpPage })),
);
const AdminPage = lazy(() =>
  import("./pages/AdminPage").then((module) => ({ default: module.AdminPage })),
);
const FamilyPage = lazy(() =>
  import("./pages/FamilyPage").then((module) => ({ default: module.FamilyPage })),
);
const RemindersPage = lazy(() =>
  import("./pages/RemindersPage").then((module) => ({ default: module.RemindersPage })),
);
const VoiceFlowPage = lazy(() =>
  import("./pages/VoiceFlowPage").then((module) => ({ default: module.VoiceFlowPage })),
);

export function AppProviders({ children }: { readonly children: ReactNode }) {
  return (
    <AppProvider>
      <SyncProvider>{children}</SyncProvider>
    </AppProvider>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<OnboardingPage />} />
        <Route path="/intake" element={<IntakePage />} />
        <Route path="/voice" element={<VoiceFlowPage />} />
        <Route path="/results" element={<ResultsPage />} />
        <Route path="/checklist" element={<ChecklistPage />} />
        <Route path="/family" element={<FamilyPage />} />
        <Route path="/help" element={<HelpPage />} />
        <Route path="/reminders" element={<RemindersPage />} />
        <Route path="/ask" element={<AskPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/schemes/:slug" element={<SchemeDetailPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

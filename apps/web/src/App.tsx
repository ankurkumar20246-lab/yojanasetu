import type { ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { AdminPage } from "./pages/AdminPage";
import { AskPage } from "./pages/AskPage";
import { ChecklistPage } from "./pages/ChecklistPage";
import { FamilyPage } from "./pages/FamilyPage";
import { HelpPage } from "./pages/HelpPage";
import { IntakePage } from "./pages/IntakePage";
import { OnboardingPage } from "./pages/OnboardingPage";
import { RemindersPage } from "./pages/RemindersPage";
import { ResultsPage } from "./pages/ResultsPage";
import { SchemeDetailPage } from "./pages/SchemeDetailPage";
import { VoiceFlowPage } from "./pages/VoiceFlowPage";
import { AppProvider } from "./state/AppContext";
import { SyncProvider } from "./state/SyncContext";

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

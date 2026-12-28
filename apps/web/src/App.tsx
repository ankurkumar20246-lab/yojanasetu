import type { ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { IntakePage } from "./pages/IntakePage";
import { OnboardingPage } from "./pages/OnboardingPage";
import { ResultsPage } from "./pages/ResultsPage";
import { SchemeDetailPage } from "./pages/SchemeDetailPage";
import { AppProvider } from "./state/AppContext";

export function AppProviders({ children }: { readonly children: ReactNode }) {
  return <AppProvider>{children}</AppProvider>;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<OnboardingPage />} />
        <Route path="/intake" element={<IntakePage />} />
        <Route path="/results" element={<ResultsPage />} />
        <Route path="/schemes/:slug" element={<SchemeDetailPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

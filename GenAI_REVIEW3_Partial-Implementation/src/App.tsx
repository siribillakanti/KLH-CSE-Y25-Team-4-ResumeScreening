import React, { useState } from 'react';
import { Sidebar, type PageRoute } from './components/Sidebar';
import type { CandidateEvaluation } from './types/screening';
import { MOCK_DEMONSTRATION_EVALUATIONS } from './data/mockEvaluations';
import { DashboardPage } from './pages/DashboardPage';
import { ResumeScreeningPage } from './pages/ResumeScreeningPage';
import { EvaluationsPage } from './pages/EvaluationsPage';
import { MethodologyPage } from './pages/MethodologyPage';

export const App: React.FC = () => {
  const [activeRoute, setActiveRoute] = useState<PageRoute>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [evaluations, setEvaluations] = useState<CandidateEvaluation[]>(
    MOCK_DEMONSTRATION_EVALUATIONS
  );
  const [selectedEvaluationId, setSelectedEvaluationId] = useState<string>(
    MOCK_DEMONSTRATION_EVALUATIONS[0].evaluationId
  );
  const [backendConnected, setBackendConnected] = useState<boolean | null>(null);

  const isDemoMode = evaluations.every((item) => item.isDemonstrationData === true);

  const handleEvaluationCreated = (newEvaluation: CandidateEvaluation) => {
    setEvaluations((prev) => [newEvaluation, ...prev]);
    setSelectedEvaluationId(newEvaluation.evaluationId);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        activeRoute={activeRoute}
        onNavigate={setActiveRoute}
        mobileOpen={mobileMenuOpen}
        onToggleMobile={() => setMobileMenuOpen((prev) => !prev)}
        backendConnected={backendConnected}
      />

      {/* Main Content Area */}
      <main className="lg:pl-64">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {activeRoute === 'dashboard' && (
            <DashboardPage
              isDemoMode={isDemoMode}
              backendConnected={backendConnected}
              onNavigate={setActiveRoute}
              onBackendStatusChange={setBackendConnected}
            />
          )}

          {activeRoute === 'screening' && (
            <ResumeScreeningPage
              onNavigate={setActiveRoute}
              onEvaluationCreated={handleEvaluationCreated}
              onBackendStatusChange={setBackendConnected}
            />
          )}

          {activeRoute === 'evaluations' && (
            <EvaluationsPage
              evaluations={evaluations}
              selectedEvaluationId={selectedEvaluationId}
              onSelectEvaluation={setSelectedEvaluationId}
            />
          )}

          {activeRoute === 'methodology' && <MethodologyPage />}
        </div>
      </main>
    </div>
  );
};

export default App;

import { Suspense, lazy } from 'react';
import { AuthProvider } from './context/AuthContext.tsx';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext.tsx';
import { AppShell } from './components/AppShell.tsx';
import { CommandPalette } from './components/CommandPalette.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';

const DashboardView = lazy(() =>
  import('./components/modules/DashboardView.tsx').then((m) => ({ default: m.DashboardView }))
);
const CompilerView = lazy(() =>
  import('./components/modules/CompilerView.tsx').then((m) => ({ default: m.CompilerView }))
);
const MLLabView = lazy(() =>
  import('./components/modules/MLLabView.tsx').then((m) => ({ default: m.MLLabView }))
);
const DeepLearningView = lazy(() =>
  import('./components/modules/DeepLearningView.tsx').then((m) => ({ default: m.DeepLearningView }))
);
const WebStudioView = lazy(() =>
  import('./components/modules/WebStudioView.tsx').then((m) => ({ default: m.WebStudioView }))
);
const ApiToolkitView = lazy(() =>
  import('./components/modules/ApiToolkitView.tsx').then((m) => ({ default: m.ApiToolkitView }))
);
const DatabaseToolsView = lazy(() =>
  import('./components/modules/DatabaseToolsView.tsx').then((m) => ({ default: m.DatabaseToolsView }))
);
const DevOpsView = lazy(() =>
  import('./components/modules/DevOpsView.tsx').then((m) => ({ default: m.DevOpsView }))
);
const AiToolkitView = lazy(() =>
  import('./components/modules/AiToolkitView.tsx').then((m) => ({ default: m.AiToolkitView }))
);
const DataScienceView = lazy(() =>
  import('./components/modules/DataScienceView.tsx').then((m) => ({ default: m.DataScienceView }))
);
const LearningHubView = lazy(() =>
  import('./components/modules/LearningHubView.tsx').then((m) => ({ default: m.LearningHubView }))
);
const ProjectsView = lazy(() =>
  import('./components/modules/ProjectsView.tsx').then((m) => ({ default: m.ProjectsView }))
);
const SettingsAndAdminView = lazy(() =>
  import('./components/modules/SettingsAndAdminView.tsx').then((m) => ({ default: m.SettingsAndAdminView }))
);

function ModuleSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-14 rounded-xl bg-slate-200 dark:bg-slate-800/70" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="h-72 rounded-xl bg-slate-200 dark:bg-slate-800/50" />
        <div className="h-72 rounded-xl bg-slate-200 dark:bg-slate-800/50" />
      </div>
    </div>
  );
}

function ActiveModuleRouter() {
  const { activeModule } = useWorkspace();

  const renderModule = () => {
    switch (activeModule) {
      case 'dashboard':
        return <DashboardView />;
      case 'compiler':
        return <CompilerView />;
      case 'ml-lab':
        return <MLLabView />;
      case 'deep-learning':
        return <DeepLearningView />;
      case 'web-studio':
        return <WebStudioView />;
      case 'api-toolkit':
        return <ApiToolkitView />;
      case 'database-tools':
        return <DatabaseToolsView />;
      case 'devops':
        return <DevOpsView />;
      case 'ai-toolkit':
        return <AiToolkitView />;
      case 'data-science':
        return <DataScienceView />;
      case 'learning-hub':
        return <LearningHubView />;
      case 'projects':
        return <ProjectsView />;
      case 'settings':
        return <SettingsAndAdminView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <ErrorBoundary key={activeModule}>
      <Suspense fallback={<ModuleSkeleton />}>{renderModule()}</Suspense>
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <WorkspaceProvider>
        <AppShell>
          <ActiveModuleRouter />
        </AppShell>
        <CommandPalette />
        <AuthModal />
      </WorkspaceProvider>
    </AuthProvider>
  );
}

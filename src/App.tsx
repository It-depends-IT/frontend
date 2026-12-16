import { ReactNode } from 'react';
import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';

import { AuthProvider, useAuth } from './context/AuthContext';
import { CasePracticeScreen } from './screens/CasePracticeScreen';
import { CmsCaseEditorScreen } from './screens/CmsCaseEditorScreen';
import { CmsCaseFormScreen } from './screens/CmsCaseFormScreen';
import { CmsCaseStepEditorScreen } from './screens/CmsCaseStepEditorScreen';
import { CmsModuleCasesScreen } from './screens/CmsModuleCasesScreen';
import { CmsModuleFormScreen } from './screens/CmsModuleFormScreen';
import { CmsModulesScreen } from './screens/CmsModulesScreen';
import { CmsScreen } from './screens/CmsScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { HomeScreen } from './screens/HomeScreen';
import { LoginScreen } from './screens/LoginScreen';
import { ModuleOverviewScreen } from './screens/ModuleOverviewScreen';
import { ModulesScreen } from './screens/ModulesScreen';
import { RegisterScreen } from './screens/RegisterScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { TwoFactorScreen } from './screens/TwoFactorScreen';
import {
  getDefaultRouteForUser,
  hasCaseWriteAccess,
  hasCmsAccess,
  hasModuleWriteAccess,
} from './services/authService';

// Guard case create/edit routes so CMS users without CASES write access redirect back to the module list (spec 22)
function GuardedCmsCaseFormRoute({
  mode,
  canWriteCases,
}: {
  mode: 'create' | 'edit';
  canWriteCases: boolean;
}) {
  const { id } = useParams<{ id: string }>();
  if (!canWriteCases) {
    return <Navigate to={id ? `/cms/modules/${id}` : '/cms/modules'} replace />;
  }
  return <CmsCaseFormScreen mode={mode} />;
}

function AppRoutes() {
  const { user, isLoading, pendingChallengeToken } = useAuth();
  const navigate = useNavigate();

  if (isLoading) {
    return (
      <div className="app-loading" role="status" aria-label="Laden">
        <div className="spinner" />
      </div>
    );
  }

  const displayName = user ? [user.name_first, user.name_last].filter(Boolean).join(' ') : '';
  const canAccessCms = hasCmsAccess(user);
  const canWriteModules = hasModuleWriteAccess(user);
  const canWriteCases = hasCaseWriteAccess(user);
  const defaultRoute = getDefaultRouteForUser(user);

  // Guard CMS routes with shared auth, 2FA, CMS role, and optional write-permission checks
  function requireCms(
    element: ReactNode,
    canWrite = true,
    writeFallbackPath = '/cms/modules',
  ): ReactNode {
    if (!user) {
      return <Navigate to={pendingChallengeToken ? '/login/2fa' : '/login'} replace />;
    }
    if (!canAccessCms) {
      return <Navigate to="/menu" replace />;
    }
    if (!canWrite) {
      return <Navigate to={writeFallbackPath} replace />;
    }
    return element;
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={
          user ? (
            <Navigate to={defaultRoute} replace />
          ) : pendingChallengeToken ? (
            <Navigate to="/login/2fa" replace />
          ) : (
            <LoginScreen onNavigateToRegister={() => navigate('/register')} />
          )
        }
      />
      <Route
        path="/register"
        element={
          user ? (
            <Navigate to={defaultRoute} replace />
          ) : pendingChallengeToken ? (
            <Navigate to="/login/2fa" replace />
          ) : (
            <RegisterScreen onNavigateToLogin={() => navigate('/login')} />
          )
        }
      />
      <Route
        path="/login/2fa"
        element={
          user ? (
            <Navigate to={defaultRoute} replace />
          ) : pendingChallengeToken ? (
            <TwoFactorScreen onBackToLogin={() => navigate('/login', { replace: true })} />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route path="/cms" element={requireCms(<DashboardScreen />)} />
      <Route path="/cms/dashboard" element={<Navigate to="/cms" replace />} />
      <Route path="/cms/modules" element={requireCms(<CmsModulesScreen />)} />
      <Route
        path="/cms/modules/nieuw"
        element={requireCms(<CmsModuleFormScreen mode="create" />, canWriteModules)}
      />
      <Route
        path="/cms/modules/:id/bewerken"
        element={requireCms(<CmsModuleFormScreen mode="edit" />, canWriteModules)}
      />
      <Route
        path="/cms/modules/:id/cases/new"
        element={requireCms(<GuardedCmsCaseFormRoute mode="create" canWriteCases={canWriteCases} />)}
      />
      <Route
        path="/cms/modules/:id/cases/:caseId/edit/steps/:stepId"
        element={requireCms(<CmsCaseStepEditorScreen />)}
      />
      <Route
        path="/cms/modules/:id/cases/:caseId/edit"
        element={requireCms(<CmsCaseEditorScreen />)}
      />
      <Route path="/cms/modules/:id" element={requireCms(<CmsModuleCasesScreen />)} />
      <Route
        path="/cms/users"
        element={requireCms(
          user ? <CmsScreen user={user} displayName={displayName} section="accounts" /> : null,
        )}
      />
      <Route
        path="/menu"
        element={
          user ? (
            <HomeScreen
              email={user.email}
              displayName={displayName}
              canAccessCms={canAccessCms}
            />
          ) : pendingChallengeToken ? (
            <Navigate to="/login/2fa" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="/modules"
        element={
          user ? (
            <ModulesScreen />
          ) : pendingChallengeToken ? (
            <Navigate to="/login/2fa" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="/modules/:moduleId"
        element={
          user ? (
            <ModuleOverviewScreen />
          ) : pendingChallengeToken ? (
            <Navigate to="/login/2fa" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="/modules/:moduleId/cases/:caseId"
        element={
          user ? (
            <CasePracticeScreen />
          ) : pendingChallengeToken ? (
            <Navigate to="/login/2fa" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="/instellingen"
        element={
          user ? (
            <SettingsScreen />
          ) : pendingChallengeToken ? (
            <Navigate to="/login/2fa" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="/leesinstellingen"
        element={
          user ? (
            <SettingsScreen />
          ) : pendingChallengeToken ? (
            <Navigate to="/login/2fa" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="*"
        element={
          <Navigate
            to={user ? defaultRoute : pendingChallengeToken ? '/login/2fa' : '/login'}
            replace
          />
        }
      />
    </Routes>
  );
}

export function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}

export default App;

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
      <Route
        path="/cms"
        element={
          user ? (
            canAccessCms ? (
              <DashboardScreen />
            ) : (
              <Navigate to="/menu" replace />
            )
          ) : pendingChallengeToken ? (
            <Navigate to="/login/2fa" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route path="/cms/dashboard" element={<Navigate to="/cms" replace />} />
      <Route
        path="/cms/modules"
        element={
          user ? (
            canAccessCms ? (
              <CmsModulesScreen />
            ) : (
              <Navigate to="/menu" replace />
            )
          ) : pendingChallengeToken ? (
            <Navigate to="/login/2fa" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="/cms/modules/nieuw"
        element={
          user ? (
            canAccessCms ? (
              canWriteModules ? (
                <CmsModuleFormScreen mode="create" />
              ) : (
                <Navigate to="/cms/modules" replace />
              )
            ) : (
              <Navigate to="/menu" replace />
            )
          ) : pendingChallengeToken ? (
            <Navigate to="/login/2fa" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="/cms/modules/:id/bewerken"
        element={
          user ? (
            canAccessCms ? (
              canWriteModules ? (
                <CmsModuleFormScreen mode="edit" />
              ) : (
                <Navigate to="/cms/modules" replace />
              )
            ) : (
              <Navigate to="/menu" replace />
            )
          ) : pendingChallengeToken ? (
            <Navigate to="/login/2fa" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="/cms/modules/:id/cases/new"
        element={
          user ? (
            canAccessCms ? (
              <GuardedCmsCaseFormRoute mode="create" canWriteCases={canWriteCases} />
            ) : (
              <Navigate to="/menu" replace />
            )
          ) : pendingChallengeToken ? (
            <Navigate to="/login/2fa" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="/cms/modules/:id/cases/:caseId/edit/steps/:stepId"
        element={
          user ? (
            canAccessCms ? (
              <CmsCaseStepEditorScreen />
            ) : (
              <Navigate to="/menu" replace />
            )
          ) : pendingChallengeToken ? (
            <Navigate to="/login/2fa" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="/cms/modules/:id/cases/:caseId/edit"
        element={
          user ? (
            canAccessCms ? (
              <CmsCaseEditorScreen />
            ) : (
              <Navigate to="/menu" replace />
            )
          ) : pendingChallengeToken ? (
            <Navigate to="/login/2fa" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="/cms/modules/:id"
        element={
          user ? (
            canAccessCms ? (
              <CmsModuleCasesScreen />
            ) : (
              <Navigate to="/menu" replace />
            )
          ) : pendingChallengeToken ? (
            <Navigate to="/login/2fa" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="/cms/users"
        element={
          user ? (
            canAccessCms ? (
              <CmsScreen user={user} displayName={displayName} section="accounts" />
            ) : (
              <Navigate to="/menu" replace />
            )
          ) : pendingChallengeToken ? (
            <Navigate to="/login/2fa" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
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

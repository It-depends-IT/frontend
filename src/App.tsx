import { ReactNode } from 'react';
import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';

import { AuthProvider, useAuth } from './context/AuthContext';
import { PreferencesProvider, useTranslation } from './context/PreferencesContext';
import { CasePracticeScreen } from './screens/CasePracticeScreen';
import { CmsCaseEditorScreen } from './screens/CmsCaseEditorScreen';
import { CmsCaseFormScreen } from './screens/CmsCaseFormScreen';
import { CmsCaseStepEditorScreen } from './screens/CmsCaseStepEditorScreen';
import { CmsCompaniesScreen } from './screens/CmsCompaniesScreen';
import { CmsCompanyDetailScreen } from './screens/CmsCompanyDetailScreen';
import { CmsModuleCasesScreen } from './screens/CmsModuleCasesScreen';
import { CmsModuleFormScreen } from './screens/CmsModuleFormScreen';
import { CmsModulesScreen } from './screens/CmsModulesScreen';
import { CmsUserDetailScreen } from './screens/CmsUserDetailScreen';
import { CmsUsersScreen } from './screens/CmsUsersScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { FinalExamModulesScreen } from './screens/FinalExamModulesScreen';
import { FinalExamOverviewScreen } from './screens/FinalExamOverviewScreen';
import { HomeScreen } from './screens/HomeScreen';
import { LoginScreen } from './screens/LoginScreen';
import { ModuleOverviewScreen } from './screens/ModuleOverviewScreen';
import { ModulesScreen } from './screens/ModulesScreen';
import { RegisterScreen } from './screens/RegisterScreen';
import { ResetPasswordScreen } from './screens/ResetPasswordScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { TheoryModulesScreen } from './screens/TheoryModulesScreen';
import { TheoryOverviewScreen } from './screens/TheoryOverviewScreen';
import { TheoryReaderScreen } from './screens/TheoryReaderScreen';
import { TwoFactorScreen } from './screens/TwoFactorScreen';
import { VerifyEmailScreen } from './screens/VerifyEmailScreen';
import {
  AuthUser,
  canAccessAnyCompanyView,
  canAccessCompany,
  getDefaultRouteForUser,
  hasCaseWriteAccess,
  hasCmsAccess,
  hasModuleWriteAccess,
  hasUsersReadAccess,
  isGeneralAdmin,
} from './services/authService';

function GuardedCmsCompanyDetailRoute({ user }: { user: AuthUser | null }) {
  const { id } = useParams<{ id: string }>();
  if (!user || !canAccessAnyCompanyView(user)) {
    return <Navigate to="/cms" replace />;
  }
  if (!id || !canAccessCompany(user, id)) {
    return <Navigate to={`/cms/companies/${encodeURIComponent(user.company_uuid)}`} replace />;
  }
  return <CmsCompanyDetailScreen />;
}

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
  const { t } = useTranslation();
  const navigate = useNavigate();

  if (isLoading) {
    return (
      <div className="app-loading" role="status" aria-label={t('app.loading')}>
        <div className="spinner" />
      </div>
    );
  }

  const displayName = user ? [user.name_first, user.name_last].filter(Boolean).join(' ') : '';
  const canAccessCms = hasCmsAccess(user);
  const canWriteModules = hasModuleWriteAccess(user);
  const canWriteCases = hasCaseWriteAccess(user);
  const canReadUsers = hasUsersReadAccess(user);
  const defaultRoute = getDefaultRouteForUser(user);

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
        path="/reset-password"
        element={user ? <Navigate to={defaultRoute} replace /> : <ResetPasswordScreen />}
      />
      <Route
        path="/verify-email"
        element={user ? <Navigate to={defaultRoute} replace /> : <VerifyEmailScreen />}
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
        path="/cms/companies/:id"
        element={requireCms(<GuardedCmsCompanyDetailRoute user={user} />)}
      />
      <Route
        path="/cms/companies"
        element={requireCms(
          isGeneralAdmin(user) ? (
            <CmsCompaniesScreen />
          ) : user && canAccessAnyCompanyView(user) ? (
            <Navigate to={`/cms/companies/${encodeURIComponent(user.company_uuid)}`} replace />
          ) : (
            <Navigate to="/cms" replace />
          ),
        )}
      />
      <Route
        path="/cms/users/:id"
        element={requireCms(<CmsUserDetailScreen />, canReadUsers, '/cms')}
      />
      <Route
        path="/cms/users"
        element={requireCms(<CmsUsersScreen />, canReadUsers, '/cms')}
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
        path="/theorie"
        element={
          user ? (
            <TheoryModulesScreen />
          ) : pendingChallengeToken ? (
            <Navigate to="/login/2fa" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="/modules/:moduleId/theories"
        element={
          user ? (
            <TheoryOverviewScreen />
          ) : pendingChallengeToken ? (
            <Navigate to="/login/2fa" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="/modules/:moduleId/theories/:theoryId"
        element={
          user ? (
            <TheoryReaderScreen />
          ) : pendingChallengeToken ? (
            <Navigate to="/login/2fa" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="/eindtoets"
        element={
          user ? (
            <FinalExamModulesScreen />
          ) : pendingChallengeToken ? (
            <Navigate to="/login/2fa" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="/modules/:moduleId/eindtoets"
        element={
          user ? (
            <FinalExamOverviewScreen />
          ) : pendingChallengeToken ? (
            <Navigate to="/login/2fa" replace />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="/modules/:moduleId/eindtoets/:caseId"
        element={
          user ? (
            <CasePracticeScreen routeMode="exam" />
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
    <PreferencesProvider>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </PreferencesProvider>
  );
}

export default App;

import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';

import { AuthProvider, useAuth } from './context/AuthContext';
import { CasePracticeScreen } from './screens/CasePracticeScreen';
import { CmsModuleCasesScreen } from './screens/CmsModuleCasesScreen';
import { CmsModulesScreen } from './screens/CmsModulesScreen';
import { CmsScreen } from './screens/CmsScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { HomeScreen } from './screens/HomeScreen';
import { LoginScreen } from './screens/LoginScreen';
import { ModuleOverviewScreen } from './screens/ModuleOverviewScreen';
import { ModulesScreen } from './screens/ModulesScreen';
import { RegisterScreen } from './screens/RegisterScreen';
import { TwoFactorScreen } from './screens/TwoFactorScreen';
import { getDefaultRouteForUser, hasCmsAccess } from './services/authService';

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

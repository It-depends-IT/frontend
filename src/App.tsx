import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';

import { AuthProvider, useAuth } from './context/AuthContext';
import { HomeScreen } from './screens/HomeScreen';
import { LoginScreen } from './screens/LoginScreen';
import { RegisterScreen } from './screens/RegisterScreen';
import { TwoFactorScreen } from './screens/TwoFactorScreen';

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

  return (
    <Routes>
      <Route
        path="/login"
        element={
          user ? (
            <Navigate to="/menu" replace />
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
            <Navigate to="/menu" replace />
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
            <Navigate to="/menu" replace />
          ) : pendingChallengeToken ? (
            <TwoFactorScreen onBackToLogin={() => navigate('/login', { replace: true })} />
          ) : (
            <Navigate to="/login" replace />
          )
        }
      />
      <Route
        path="/menu"
        element={
          user ? (
            <HomeScreen email={user.email} displayName={displayName} />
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
            to={user ? '/menu' : pendingChallengeToken ? '/login/2fa' : '/login'}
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

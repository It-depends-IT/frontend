import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AuthProvider, useAuth } from './src/context/AuthContext';
import { HomeScreen } from './src/screens/HomeScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { RegisterScreen } from './src/screens/RegisterScreen';
import { TwoFactorScreen } from './src/screens/TwoFactorScreen';
import { tokens } from './src/theme/tokens';

function AppContent() {
  const { user, isLoading, pendingChallengeToken } = useAuth();
  const [authScreen, setAuthScreen] = useState<'login' | 'register'>('login');

  if (isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={tokens.colors.brandPrimary} />
      </View>
    );
  }

  const displayName = user ? [user.name_first, user.name_last].filter(Boolean).join(' ') : '';

  return (
    <View style={styles.container}>
      {user ? (
        <HomeScreen email={user.email} displayName={displayName} />
      ) : pendingChallengeToken ? (
        <TwoFactorScreen onBackToLogin={() => setAuthScreen('login')} />
      ) : authScreen === 'register' ? (
        <RegisterScreen onNavigateToLogin={() => setAuthScreen('login')} />
      ) : (
        <LoginScreen onNavigateToRegister={() => setAuthScreen('register')} />
      )}
      <StatusBar style="auto" />
    </View>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: tokens.colors.surfacePage,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tokens.colors.surfacePage,
  },
});

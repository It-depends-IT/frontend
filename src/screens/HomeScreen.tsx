import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../context/AuthContext';
import { tokens } from '../theme/tokens';

const umcgLogo = require('../../assets/images/umcg-logo.png');
const motherIllustration = require('../../assets/images/mother-illustration.png');
const babyIllustration = require('../../assets/images/baby-illustration.png');

type Props = {
  email: string;
  displayName?: string;
};

export function HomeScreen({ email, displayName }: Props) {
  const { signOut } = useAuth();
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const greetingName = displayName && displayName.trim() !== '' ? displayName.trim() : email;

  async function handleLogout() {
    setIsSigningOut(true);
    try {
      await signOut();
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.pageContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header} role="banner">
        <View style={styles.brandGroup}>
          <View style={styles.logoFrame} accessible={false}>
            <Image
              source={umcgLogo}
              style={styles.logoImage}
              resizeMode="contain"
              accessibilityLabel="UMCG"
            />
          </View>
          <View style={styles.brandNames}>
            <Text style={styles.brandTitle}>Kraamafdeling Oefenen</Text>
            <Text style={styles.brandSubtitle}>Menu</Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            testID="help-button"
            role="button"
            onPress={() => setInfoMessage('Hulp en uitleg worden in een volgende sprint toegevoegd.')}
            style={styles.headerLink}
          >
            <Text style={styles.headerLinkText}>Help</Text>
          </Pressable>
          <Pressable
            testID="settings-button"
            role="button"
            onPress={() => setInfoMessage('Leesinstellingen worden in een volgende sprint toegevoegd.')}
            style={styles.headerLink}
          >
            <Text style={styles.headerLinkText}>Instellingen</Text>
          </Pressable>
          <Pressable
            testID="logout-button"
            role="button"
            disabled={isSigningOut}
            onPress={() => void handleLogout()}
            style={styles.headerLink}
          >
            <Text style={styles.headerLinkText}>
              {isSigningOut ? 'Uitloggen...' : 'Uitloggen'}
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.main}>
        <Text testID="welcome-text" style={styles.greeting} role="heading">
          Welkom terug {greetingName}!
        </Text>

        {infoMessage ? (
          <View style={styles.infoBox}>
            <Text testID="menu-info" role="status" style={styles.infoText}>
              {infoMessage}
            </Text>
          </View>
        ) : null}

        <View style={styles.menuCard}>
          <Pressable
            testID="menu-cases-button"
            role="button"
            onPress={() => setInfoMessage('Oefenen met een casus wordt in een volgende sprint toegevoegd.')}
            style={({ pressed }) => [
              styles.menuOptionPrimary,
              pressed && styles.menuOptionPrimaryPressed,
            ]}
          >
            <Text style={styles.menuOptionPrimaryText}>Oefenen met een casus</Text>
          </Pressable>

          <Pressable
            testID="menu-theory-button"
            role="button"
            onPress={() => setInfoMessage('Theorie bekijken wordt in een volgende sprint toegevoegd.')}
            style={({ pressed }) => [
              styles.menuOptionSecondary,
              pressed && styles.menuOptionSecondaryPressed,
            ]}
          >
            <Text style={styles.menuOptionSecondaryText}>Theorie bekijken</Text>
          </Pressable>

          <Pressable
            testID="menu-exam-button"
            role="button"
            onPress={() => setInfoMessage('Eindtoets wordt in een volgende sprint toegevoegd.')}
            style={({ pressed }) => [
              styles.menuOptionSecondary,
              pressed && styles.menuOptionSecondaryPressed,
            ]}
          >
            <Text style={styles.menuOptionSecondaryText}>Eindtoets</Text>
          </Pressable>
        </View>

        <View style={styles.illustrations} importantForAccessibility="no-hide-descendants">
          <Image
            source={motherIllustration}
            style={styles.motherImage}
            resizeMode="contain"
            accessible={false}
          />
          <Image
            source={babyIllustration}
            style={styles.babyImage}
            resizeMode="contain"
            accessible={false}
          />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: tokens.colors.surfacePage,
  },
  pageContent: {
    flexGrow: 1,
    alignItems: 'center',
    paddingBottom: tokens.spacing.xxl,
  },
  header: {
    width: '100%',
    minHeight: 76,
    backgroundColor: tokens.colors.surfaceCard,
    borderBottomWidth: 1,
    borderBottomColor: '#e8dace',
    paddingHorizontal: 40,
    paddingVertical: 14,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.spacing.md,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.md,
  },
  logoFrame: {
    width: 130,
    height: 30,
    overflow: 'hidden',
    position: 'relative',
  },
  logoImage: {
    position: 'absolute',
    width: 298,
    height: 167.33,
    left: -78.5,
    top: -68.8,
  },
  brandNames: {
    justifyContent: 'center',
  },
  brandTitle: {
    ...tokens.typography.bodyStrong,
    color: tokens.colors.textPrimary,
  },
  brandSubtitle: {
    ...tokens.typography.small,
    color: tokens.colors.textSecondary,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.lg,
  },
  headerLink: {
    minHeight: 44,
    paddingHorizontal: tokens.spacing.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerLinkText: {
    ...tokens.typography.smallStrong,
    color: tokens.colors.brandPrimary,
  },
  main: {
    width: '100%',
    maxWidth: 880,
    paddingHorizontal: tokens.spacing.xl,
    paddingTop: 52,
    gap: tokens.spacing.xl,
    alignItems: 'center',
  },
  greeting: {
    ...tokens.typography.h1,
    color: tokens.colors.textPrimary,
    textAlign: 'center',
  },
  infoBox: {
    width: '100%',
    backgroundColor: tokens.colors.brandHero,
    borderWidth: 1,
    borderColor: tokens.colors.borderDefault,
    borderRadius: tokens.radii.m,
    padding: tokens.spacing.md,
  },
  infoText: {
    ...tokens.typography.small,
    color: tokens.colors.textPrimary,
    textAlign: 'center',
  },
  menuCard: {
    width: '100%',
    backgroundColor: tokens.colors.surfaceCard,
    borderWidth: 1,
    borderColor: tokens.colors.borderStrong,
    borderRadius: tokens.radii.l,
    padding: 28,
    gap: 16,
  },
  menuOptionPrimary: {
    width: '100%',
    height: 100,
    backgroundColor: tokens.colors.brandPrimary,
    borderRadius: 10,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuOptionPrimaryPressed: {
    backgroundColor: tokens.colors.brandPrimaryPressed,
  },
  menuOptionPrimaryText: {
    fontSize: 22,
    fontWeight: '800',
    color: tokens.colors.textInverse,
    textAlign: 'center',
  },
  menuOptionSecondary: {
    width: '100%',
    height: 100,
    backgroundColor: tokens.colors.surfaceCard,
    borderWidth: 1,
    borderColor: tokens.colors.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuOptionSecondaryPressed: {
    backgroundColor: tokens.colors.surfacePage,
  },
  menuOptionSecondaryText: {
    fontSize: 22,
    fontWeight: '800',
    color: tokens.colors.brandPrimary,
    textAlign: 'center',
  },
  illustrations: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 32,
    marginTop: tokens.spacing.md,
  },
  motherImage: {
    width: 192,
    height: 176,
  },
  babyImage: {
    width: 228,
    height: 189,
  },
});

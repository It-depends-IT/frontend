import { ReactNode } from 'react';
import { Image, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { tokens } from '../theme/tokens';

const umcgLogo = require('../../assets/images/umcg-logo.png');
const motherIllustration = require('../../assets/images/mother-illustration.png');
const babyIllustration = require('../../assets/images/baby-illustration.png');

export type HeroBullet = {
  bold: string;
  rest?: string;
};

type AuthSplitLayoutProps = {
  heroTitle: string;
  heroSubtitle?: string;
  heroBullets?: HeroBullet[];
  children: ReactNode;
};

export function AuthSplitLayout({
  heroTitle,
  heroSubtitle,
  heroBullets,
  children,
}: AuthSplitLayoutProps) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= tokens.sizes.desktopBreakpoint;

  return (
    <ScrollView
      contentContainerStyle={[styles.page, isDesktop ? styles.pageDesktop : styles.pageMobile]}
      keyboardShouldPersistTaps="handled"
    >
      <View style={[styles.hero, isDesktop ? styles.heroDesktop : styles.heroMobile]}>
        <View style={[styles.brandRow, isDesktop && styles.brandRowDesktop]} role="banner">
          <View style={styles.logoFrame} accessible={false}>
            <Image
              source={umcgLogo}
              style={styles.logoImage}
              resizeMode="contain"
              accessibilityLabel="UMCG"
            />
          </View>
          <Text style={styles.brandSubtitle}>Kraamafdeling Oefenen</Text>
        </View>

        <View style={styles.heroBody}>
          <Text style={[styles.heroTitle, !isDesktop && styles.heroTitleMobile]} role="heading">
            {heroTitle}
          </Text>

          {heroSubtitle ? <Text style={styles.heroSubtitle}>{heroSubtitle}</Text> : null}

          {heroBullets && heroBullets.length > 0 ? (
            <View style={styles.bulletList}>
              {heroBullets.map((item, index) => (
                <View key={index} style={styles.bulletRow}>
                  <Text style={styles.bulletDot} accessible={false}>
                    {'\u2022'}
                  </Text>
                  <Text style={styles.bulletText}>
                    <Text style={styles.bulletBold}>{item.bold}</Text>
                    {item.rest ? ` ${item.rest}` : ''}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          {isDesktop ? (
            <View
              style={[
                styles.illustrations,
                heroBullets && heroBullets.length > 0
                  ? styles.illustrationsCompact
                  : styles.illustrationsTall,
              ]}
              accessible={false}
              importantForAccessibility="no-hide-descendants"
            >
              <Image source={motherIllustration} style={styles.motherImage} resizeMode="contain" />
              <Image source={babyIllustration} style={styles.babyImage} resizeMode="contain" />
            </View>
          ) : null}
        </View>
      </View>

      <View style={[styles.formArea, isDesktop ? styles.formAreaDesktop : styles.formAreaMobile]}>
        <View style={[styles.card, isDesktop && styles.cardDesktop]}>{children}</View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    backgroundColor: tokens.colors.surfacePage,
  },
  pageDesktop: {
    flexDirection: 'row',
    minHeight: '100%',
  },
  pageMobile: {
    flexDirection: 'column',
  },
  hero: {
    backgroundColor: tokens.colors.brandHero,
  },
  heroDesktop: {
    width: '55%',
    paddingHorizontal: tokens.spacing.heroPaddingHorizontal,
    paddingTop: tokens.spacing.heroPaddingTop,
    paddingBottom: tokens.spacing.xxl,
  },
  heroMobile: {
    width: '100%',
    paddingHorizontal: tokens.spacing.xl,
    paddingTop: tokens.spacing.xl,
    paddingBottom: tokens.spacing.xl,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: tokens.spacing.xl,
    marginBottom: tokens.spacing.xxl,
  },
  brandRowDesktop: {
    marginBottom: 50,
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
  brandSubtitle: {
    ...tokens.typography.bodyStrong,
    color: tokens.colors.textPrimary,
  },
  heroBody: {
    gap: tokens.spacing.xl,
    maxWidth: 548,
  },
  heroTitle: {
    ...tokens.typography.display,
    color: tokens.colors.textPrimary,
  },
  heroTitleMobile: {
    ...tokens.typography.h1,
  },
  heroSubtitle: {
    ...tokens.typography.bodyStrong,
    color: tokens.colors.textPrimary,
  },
  bulletList: {
    gap: tokens.spacing.md,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: tokens.spacing.sm,
  },
  bulletDot: {
    ...tokens.typography.bullet,
    color: tokens.colors.textPrimary,
    fontWeight: '700',
  },
  bulletText: {
    flex: 1,
    ...tokens.typography.bullet,
    color: tokens.colors.textPrimary,
  },
  bulletBold: {
    fontWeight: '600',
  },
  illustrations: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 40,
  },
  illustrationsTall: {
    minHeight: 352,
  },
  illustrationsCompact: {
    minHeight: 257,
  },
  motherImage: {
    width: 123.25,
    height: 250.89,
  },
  babyImage: {
    width: 359.89,
    height: 135.86,
  },
  formArea: {
    flex: 1,
    justifyContent: 'center',
  },
  formAreaDesktop: {
    alignItems: 'flex-start',
    paddingLeft: 48,
    paddingRight: tokens.spacing.xxl,
    paddingVertical: tokens.spacing.xxl,
  },
  formAreaMobile: {
    alignItems: 'center',
    paddingHorizontal: tokens.spacing.lg,
    paddingVertical: tokens.spacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: tokens.sizes.cardMaxWidth,
    backgroundColor: tokens.colors.surfaceCard,
    borderWidth: 1,
    borderColor: tokens.colors.borderDefault,
    borderRadius: tokens.radii.xl,
    padding: tokens.spacing.xxl,
    shadowColor: '#17324d',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 4,
  },
  cardDesktop: {
    minHeight: 557,
    justifyContent: 'flex-start',
  },
});

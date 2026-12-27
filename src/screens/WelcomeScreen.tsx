// ─────────────────────────────────────────────────────────────
// src/screens/WelcomeScreen.tsx
//
// The very first screen users see when they open MindLink.
// Matches the dark forest mockup exactly — animated logo rings,
// headline with italic teal accent, feature pills, two buttons.
// ─────────────────────────────────────────────────────────────

import React, { useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity,
  StyleSheet, Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { StackNavigationProp } from '@react-navigation/stack';
import { AuthStackParamList } from '../navigation/AppNavigator';
import { Colors, Typography, Spacing, BorderRadius } from '../theme';

// ── Types ────────────────────────────────────────────────────
type Props = {
  navigation: StackNavigationProp<AuthStackParamList, 'Welcome'>;
};

// Features shown as pills on the screen
const FEATURES = [
  'AI companion', 'Mood tracking',
  'Sleep health', 'Journaling', 'Crisis support',
];

// ─────────────────────────────────────────────────────────────
export default function WelcomeScreen({ navigation }: Props) {

  // ── Animation values ─────────────────────────────────────
  // Animated.Value starts at 0 and we animate it to 1
  // This controls opacity (fade in) and translateY (slide up)
  const fadeAnim   = useRef(new Animated.Value(0)).current;
  const slideAnim  = useRef(new Animated.Value(30)).current;
  const ringAnim   = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Run animations in sequence when screen mounts
    Animated.sequence([
      // 1. Fade in the logo rings (0 → 1 over 600ms)
      Animated.timing(ringAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      // 2. Fade + slide up the text content
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, []);

  // ─────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safe} edges={['top','bottom']}>
      <LinearGradient
        colors={[Colors.bgDark, '#0F2219', Colors.bgDark]}
        locations={[0, 0.5, 1]}
        style={styles.container}
      >

        {/* ── Animated logo ring stack ────────────────────── */}
        <Animated.View style={[styles.logoWrap, { opacity: ringAnim }]}>
          {/* Three rings growing outward — absolute positioned */}
          <View style={styles.ring3} />
          <View style={styles.ring2} />
          <View style={styles.ring1} />
          {/* Central green circle */}
          <View style={styles.logoCircle}>
            <Text style={styles.logoSymbol}>✦</Text>
          </View>
        </Animated.View>

        {/* ── Animated text content ───────────────────────── */}
        {/* The whole text block fades in and slides up together */}
        <Animated.View
          style={{
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
            alignItems: 'center',
            width: '100%',
          }}
        >
          {/* Headline — two-line with italic teal accent word */}
          <Text style={styles.headline}>
            {'Your mind\ndeserves '}
            <Text style={styles.headlineAccent}>care</Text>
          </Text>

          {/* Subtitle */}
          <Text style={styles.subtitle}>
            MindLink is your personal AI wellness companion —{'\n'}
            here every day, every moment.
          </Text>

          {/* Feature pills — flex row that wraps */}
          <View style={styles.pillsRow}>
            {FEATURES.map((feature) => (
              <View key={feature} style={styles.pill}>
                <Text style={styles.pillText}>{feature}</Text>
              </View>
            ))}
          </View>

          {/* Primary CTA — navigates to onboarding */}
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => navigation.navigate('Onboarding')}
            activeOpacity={0.85}
          >
            <Text style={styles.primaryBtnText}>
              Get started — it's free
            </Text>
          </TouchableOpacity>

          {/* Ghost button — for returning users */}
          <TouchableOpacity
            style={styles.ghostBtn}
            onPress={() => navigation.navigate('Login')}
            activeOpacity={0.7}
          >
            <Text style={styles.ghostBtnText}>
              I already have an account
            </Text>
          </TouchableOpacity>

          <Text style={styles.terms}>
            By continuing you agree to our Terms & Privacy Policy
          </Text>
        </Animated.View>

      </LinearGradient>
    </SafeAreaView>
  );
}

// ─────────────────────────────────────────────────────────────
// STYLES
// In React Native, all "CSS" is written as JavaScript objects.
// - No px units — numbers are density-independent pixels
// - No class names — we reference styles directly
// ─────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.bgDark,
  },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical: Spacing.xl,
  },

  // ── Logo rings ─────────────────────────────────────────────
  logoWrap: {
    width: 90,
    height: 90,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  // Each ring is absolutely positioned and grows larger
  ring1: {
    position: 'absolute',
    width: 90, height: 90, borderRadius: 45,
    borderWidth: 1, borderColor: Colors.teal,
  },
  ring2: {
    position: 'absolute',
    width: 116, height: 116, borderRadius: 58,
    borderWidth: 1, borderColor: Colors.tealDark,
    opacity: 0.5,
  },
  ring3: {
    position: 'absolute',
    width: 142, height: 142, borderRadius: 71,
    borderWidth: 1, borderColor: Colors.tealDark,
    opacity: 0.25,
  },
  logoCircle: {
    width: 52, height: 52, borderRadius: 26,
    backgroundColor: Colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoSymbol: {
    fontSize: 22,
    color: Colors.bgDark,
  },

  // ── Text ───────────────────────────────────────────────────
  headline: {
    fontFamily: Typography.serif,
    fontSize: Typography.sizes.hero,
    color: Colors.textPrimary,
    textAlign: 'center',
    lineHeight: 46,
    marginBottom: Spacing.sm,
  },
  headlineAccent: {
    fontFamily: Typography.serifItalic,
    color: Colors.teal,
  },
  subtitle: {
    fontFamily: Typography.sans,
    fontSize: Typography.sizes.md,
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.lg,
    paddingHorizontal: Spacing.sm,
  },

  // ── Pills ──────────────────────────────────────────────────
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.bgInput,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  pillText: {
    fontFamily: Typography.sans,
    fontSize: Typography.sizes.sm,
    color: Colors.textMuted,
  },

  // ── Buttons ────────────────────────────────────────────────
  primaryBtn: {
    width: '100%',
    backgroundColor: Colors.teal,
    borderRadius: BorderRadius.md,
    paddingVertical: 15,
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  primaryBtnText: {
    fontFamily: Typography.sansMedium,
    fontSize: Typography.sizes.md,
    color: Colors.bgDark,
  },
  ghostBtn: {
    width: '100%',
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.tealDark + '66',
    paddingVertical: 15,
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  ghostBtnText: {
    fontFamily: Typography.sans,
    fontSize: Typography.sizes.md,
    color: Colors.textMuted,
  },
  terms: {
    fontFamily: Typography.sans,
    fontSize: Typography.sizes.xs,
    color: Colors.textFaint,
    textAlign: 'center',
  },
});

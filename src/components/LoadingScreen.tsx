// ─────────────────────────────────────────────────────────────
// src/components/LoadingScreen.tsx
//
// A polished full-screen loading state used across the app
// while data is being fetched from the backend.
//
// Usage:
//   if (isLoading) return <LoadingScreen message="Loading your mood history..." />;
// ─────────────────────────────────────────────────────────────

import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing } from '../theme';

type Props = {
  message?: string;   // optional text below the spinner
  fullScreen?: boolean; // whether to take the full screen or just a section
};

export default function LoadingScreen({
  message    = 'Loading...',
  fullScreen = true,
}: Props) {

  // Pulsing animation for the logo mark
  const pulseAnim = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue:         1,
          duration:        800,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue:         0.6,
          duration:        800,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [pulseAnim]);

  const content = (
    <View style={styles.center}>
      {/* Pulsing MindLink logo mark */}
      <Animated.View style={[styles.logoMark, { opacity: pulseAnim }]}>
        <Text style={styles.logoLetter}>M</Text>
      </Animated.View>

      {/* Three animated dots */}
      <View style={styles.dotsRow}>
        {[0, 1, 2].map(i => (
          <Dot key={i} delay={i * 200} />
        ))}
      </View>

      {/* Message */}
      {message ? (
        <Text style={styles.message}>{message}</Text>
      ) : null}
    </View>
  );

  if (fullScreen) {
    return (
      <SafeAreaView style={styles.safe} edges={['top','bottom']}>
        {content}
      </SafeAreaView>
    );
  }

  return <View style={styles.inline}>{content}</View>;
}

// ─────────────────────────────────────────────────────────────
// DOT — individual animated loading dot
// ─────────────────────────────────────────────────────────────
function Dot({ delay }: { delay: number }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(anim, {
          toValue:         -6,
          duration:        300,
          useNativeDriver: true,
        }),
        Animated.timing(anim, {
          toValue:         0,
          duration:        300,
          useNativeDriver: true,
        }),
        Animated.delay(600 - delay),
      ])
    ).start();
  }, [anim, delay]);

  return (
    <Animated.View
      style={[styles.dot, { transform: [{ translateY: anim }] }]}
    />
  );
}

// ─────────────────────────────────────────────────────────────
// STYLES
// ─────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: {
    flex:            1,
    backgroundColor: Colors.bgDark,
  },
  inline: {
    flex:            1,
    backgroundColor: 'transparent',
  },
  center: {
    flex:           1,
    alignItems:     'center',
    justifyContent: 'center',
    gap:            Spacing.md,
  },
  logoMark: {
    width:          56,
    height:         56,
    borderRadius:   28,
    backgroundColor: Colors.teal,
    alignItems:     'center',
    justifyContent: 'center',
    marginBottom:   Spacing.xs,
  },
  logoLetter: {
    fontFamily: Typography.serif,
    fontSize:   24,
    color:      Colors.bgDark,
  },
  dotsRow: {
    flexDirection: 'row',
    gap:           8,
    alignItems:    'center',
  },
  dot: {
    width:           8,
    height:          8,
    borderRadius:    4,
    backgroundColor: Colors.teal,
  },
  message: {
    fontFamily: Typography.sans,
    fontSize:   Typography.sizes.sm,
    color:      Colors.textMuted,
    textAlign:  'center',
  },
});

// ─────────────────────────────────────────────────────────────
// src/components/ErrorBoundary.tsx
//
// Catches JavaScript errors anywhere in the component tree
// and shows a friendly "something went wrong" screen instead
// of crashing the app.
//
// HOW IT WORKS:
//   React class components can implement componentDidCatch().
//   When any child component throws an error, React walks up
//   the tree until it finds an ErrorBoundary and renders its
//   fallback UI instead.
//
//   Note: ErrorBoundaries must be CLASS components — hooks
//   cannot catch render errors.
//
// USAGE in App.tsx:
//   <ErrorBoundary>
//     <AuthProvider>
//       <AppNavigator />
//     </AuthProvider>
//   </ErrorBoundary>
// ─────────────────────────────────────────────────────────────

import React, { Component, ReactNode, ErrorInfo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, BorderRadius } from '../theme';

// ─────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────
interface Props {
  children:  ReactNode;
  onReset?:  () => void; // optional callback when user taps "Try again"
}

interface State {
  hasError:    boolean;
  error:       Error | null;
  errorInfo:   ErrorInfo | null;
}

// ─────────────────────────────────────────────────────────────
// CLASS COMPONENT
// ─────────────────────────────────────────────────────────────
export class ErrorBoundary extends Component<Props, State> {

  constructor(props: Props) {
    super(props);
    this.state = {
      hasError:  false,
      error:     null,
      errorInfo: null,
    };
  }

  // Called when a child throws — update state to show fallback
  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error };
  }

  // Called after render with error details — log it
  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({ errorInfo });

    // In production: send to an error tracking service like Sentry
    // Sentry.captureException(error, { extra: errorInfo });
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  // Reset the error state and try rendering children again
  handleReset = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <SafeAreaView style={styles.safe} edges={['top','bottom']}>
          <View style={styles.container}>
            {/* Icon */}
            <View style={styles.iconWrap}>
              <Text style={styles.icon}>⚠️</Text>
            </View>

            {/* Heading */}
            <Text style={styles.title}>Something went wrong</Text>
            <Text style={styles.subtitle}>
              MindLink ran into an unexpected error.{'\n'}
              Your data is safe — tap below to try again.
            </Text>

            {/* Error detail — only in development */}
            {__DEV__ && this.state.error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorTitle}>
                  {this.state.error.name}: {this.state.error.message}
                </Text>
                <Text style={styles.errorStack} numberOfLines={6}>
                  {this.state.error.stack}
                </Text>
              </View>
            )}

            {/* Try again button */}
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={this.handleReset}
              activeOpacity={0.85}
            >
              <Text style={styles.retryBtnText}>Try again</Text>
            </TouchableOpacity>

            {/* Contact support */}
            <Text style={styles.supportText}>
              If this keeps happening, contact support@mindlink.app
            </Text>
          </View>
        </SafeAreaView>
      );
    }

    return this.props.children;
  }
}

// ─────────────────────────────────────────────────────────────
// STYLES
// ─────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: {
    flex:            1,
    backgroundColor: Colors.bgDark,
  },
  container: {
    flex:              1,
    alignItems:        'center',
    justifyContent:    'center',
    paddingHorizontal: Spacing.screenPadding,
    paddingVertical:   Spacing.xl,
  },
  iconWrap: {
    width:          72,
    height:         72,
    borderRadius:   36,
    backgroundColor: Colors.bgCard,
    borderWidth:    1,
    borderColor:    Colors.border,
    alignItems:     'center',
    justifyContent: 'center',
    marginBottom:   Spacing.lg,
  },
  icon: {
    fontSize: 32,
  },
  title: {
    fontFamily:   Typography.serif,
    fontSize:     Typography.sizes.xxl,
    color:        Colors.textPrimary,
    textAlign:    'center',
    marginBottom: Spacing.sm,
  },
  subtitle: {
    fontFamily:   Typography.sans,
    fontSize:     Typography.sizes.md,
    color:        Colors.textMuted,
    textAlign:    'center',
    lineHeight:   22,
    marginBottom: Spacing.lg,
  },
  errorBox: {
    width:           '100%',
    backgroundColor: 'rgba(226,75,74,0.08)',
    borderWidth:     1,
    borderColor:     'rgba(226,75,74,0.25)',
    borderRadius:    BorderRadius.md,
    padding:         Spacing.md,
    marginBottom:    Spacing.lg,
  },
  errorTitle: {
    fontFamily:   Typography.sansMedium,
    fontSize:     Typography.sizes.sm,
    color:        Colors.error,
    marginBottom: Spacing.xs,
  },
  errorStack: {
    fontFamily: Typography.sans,
    fontSize:   10,
    color:      Colors.textFaint,
    lineHeight: 16,
  },
  retryBtn: {
    width:           '100%',
    backgroundColor: Colors.teal,
    borderRadius:    BorderRadius.md,
    paddingVertical: 15,
    alignItems:      'center',
    marginBottom:    Spacing.md,
  },
  retryBtnText: {
    fontFamily: Typography.sansMedium,
    fontSize:   Typography.sizes.md,
    color:      Colors.bgDark,
  },
  supportText: {
    fontFamily: Typography.sans,
    fontSize:   Typography.sizes.xs,
    color:      Colors.textFaint,
    textAlign:  'center',
  },
});

export default ErrorBoundary;

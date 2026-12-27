// ─────────────────────────────────────────────────────────────
// src/screens/LoginScreen.tsx
//
// The sign-in screen for returning MindLink users.
//
// Sections:
//   • Logo + headline
//   • Email + password inputs
//   • Forgot password link
//   • Sign in button (with loading state)
//   • "Or continue with" divider
//   • Google + Apple OAuth buttons
//   • "Don't have an account" → back to Welcome
//
// New concepts introduced here:
//   • Form validation    — check fields before submitting
//   • secureTextEntry   — hides password characters
//   • Keyboard handling — dismiss on tap outside
//   • Loading state     — disable button while submitting
//   • Input refs        — jump to next field on Enter
// ─────────────────────────────────────────────────────────────

import React, { useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
  ActivityIndicator,
  Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons }       from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StackNavigationProp } from '@react-navigation/stack';
import { AuthStackParamList }  from '../navigation/AppNavigator';
import { Colors, Typography, Spacing, BorderRadius } from '../theme';
import { useAuth } from '../hooks/useAuth';

// ─────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────
type Props = {
  navigation: StackNavigationProp<AuthStackParamList, 'Login'>;
};

type FieldError = {
  email?:    string;
  password?: string;
  general?:  string;
};

// ─────────────────────────────────────────────────────────────
// VALIDATION
// ─────────────────────────────────────────────────────────────
function validateEmail(email: string): boolean {
  // Basic email format check — good enough for client-side
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function validate(email: string, password: string): FieldError {
  const errors: FieldError = {};
  if (!email.trim())             errors.email    = 'Email is required.';
  else if (!validateEmail(email)) errors.email    = 'Enter a valid email address.';
  if (!password)                  errors.password = 'Password is required.';
  else if (password.length < 6)   errors.password = 'Password must be at least 6 characters.';
  return errors;
}

// ─────────────────────────────────────────────────────────────
// INPUT COMPONENT
// Reusable styled text input with label, error, and icon.
// ─────────────────────────────────────────────────────────────
type InputProps = {
  label:        string;
  value:        string;
  onChangeText: (t: string) => void;
  placeholder:  string;
  error?:       string;
  icon:         string;
  secureEntry?: boolean;
  keyboardType?: 'default' | 'email-address';
  returnKeyType?: 'next' | 'done';
  onSubmitEditing?: () => void;
  inputRef?:    React.RefObject<TextInput | null>;
  autoCapitalize?: 'none' | 'sentences';
};

function FormInput({
  label, value, onChangeText, placeholder, error,
  icon, secureEntry, keyboardType, returnKeyType,
  onSubmitEditing, inputRef, autoCapitalize,
}: InputProps) {
  const [showPw, setShowPw]     = useState(false);
  const [focused, setFocused]   = useState(false);

  return (
    <View style={inputStyles.wrap}>
      <Text style={inputStyles.label}>{label}</Text>
      <View style={[
        inputStyles.row,
        focused && inputStyles.rowFocused,
        !!error && inputStyles.rowError,
      ]}>
        {/* Left icon */}
        <View style={inputStyles.iconWrap}>
          <Ionicons
            name={icon as never}
            size={16}
            color={focused ? Colors.teal : Colors.textFaint}
          />
        </View>

        {/* The actual input */}
        <TextInput
          ref={inputRef}
          style={inputStyles.input}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={Colors.textFaint}
          secureTextEntry={secureEntry && !showPw}
          keyboardType={keyboardType ?? 'default'}
          autoCapitalize={autoCapitalize ?? 'none'}
          autoCorrect={false}
          returnKeyType={returnKeyType ?? 'done'}
          onSubmitEditing={onSubmitEditing}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          selectionColor={Colors.teal}
          blurOnSubmit={returnKeyType === 'done'}
        />

        {/* Show/hide password eye icon */}
        {secureEntry && (
          <TouchableOpacity
            style={inputStyles.eyeBtn}
            onPress={() => setShowPw(v => !v)}
            activeOpacity={0.7}
          >
            <Ionicons
              name={showPw ? 'eye-off-outline' : 'eye-outline'}
              size={16}
              color={Colors.textFaint}
            />
          </TouchableOpacity>
        )}
      </View>

      {/* Inline error message */}
      {error ? (
        <View style={inputStyles.errorRow}>
          <Ionicons name="alert-circle-outline" size={12} color={Colors.error} />
          <Text style={inputStyles.errorText}>{error}</Text>
        </View>
      ) : null}
    </View>
  );
}

const inputStyles = StyleSheet.create({
  wrap:   { marginBottom: Spacing.md },
  label:  {
    fontFamily: Typography.sans,
    fontSize:   Typography.sizes.xs,
    color:      Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom:  Spacing.xs,
  },
  row: {
    flexDirection:   'row',
    alignItems:      'center',
    backgroundColor: Colors.bgInput,
    borderRadius:    BorderRadius.md,
    borderWidth:     1,
    borderColor:     Colors.border,
    overflow:        'hidden',
  },
  rowFocused: {
    borderColor:     Colors.teal,
    backgroundColor: 'rgba(29,158,117,0.06)',
  },
  rowError: {
    borderColor: Colors.error,
  },
  iconWrap: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical:   14,
  },
  input: {
    flex:       1,
    fontFamily: Typography.sans,
    fontSize:   Typography.sizes.md,
    color:      Colors.textPrimary,
    paddingVertical:  Platform.OS === 'ios' ? 14 : 10,
    paddingRight:     Spacing.sm,
  },
  eyeBtn: {
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical:   14,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           4,
    marginTop:     Spacing.xs,
  },
  errorText: {
    fontFamily: Typography.sans,
    fontSize:   Typography.sizes.xs,
    color:      Colors.error,
  },
});

// ─────────────────────────────────────────────────────────────
// OAUTH BUTTON
// ─────────────────────────────────────────────────────────────
function OAuthButton({
  label,
  icon,
  onPress,
}: {
  label:   string;
  icon:    string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={oauthStyles.btn}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <Ionicons name={icon as never} size={18} color={Colors.textSecondary} />
      <Text style={oauthStyles.label}>{label}</Text>
    </TouchableOpacity>
  );
}

const oauthStyles = StyleSheet.create({
  btn: {
    flex:            1,
    flexDirection:   'row',
    alignItems:      'center',
    justifyContent:  'center',
    gap:             Spacing.sm,
    backgroundColor: Colors.bgCard,
    borderRadius:    BorderRadius.md,
    borderWidth:     1,
    borderColor:     Colors.border,
    paddingVertical: 13,
  },
  label: {
    fontFamily: Typography.sans,
    fontSize:   Typography.sizes.sm,
    color:      Colors.textSecondary,
  },
});

// ─────────────────────────────────────────────────────────────
// MAIN SCREEN COMPONENT
// ─────────────────────────────────────────────────────────────
export default function LoginScreen({ navigation }: Props) {

  // ── Form state ───────────────────────────────────────────
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors]     = useState<FieldError>({});
  const [isLoading, setLoading] = useState(false);

  // ── Auth context — provides the real login function ──────
  const { login } = useAuth();

  // ── Ref for jumping from email → password on Enter ───────
  const passwordRef = useRef<TextInput>(null);

  // ── Shake animation for invalid form submit ──────────────
  const shakeAnim = useRef(new Animated.Value(0)).current;

  const shake = useCallback(() => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue:  8, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -8, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue:  6, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -6, duration: 60, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue:  0, duration: 60, useNativeDriver: true }),
    ]).start();
  }, [shakeAnim]);

  // ── Sign in handler ──────────────────────────────────────
  const handleSignIn = useCallback(async () => {
    // 1. Validate fields client-side first
    const fieldErrors = validate(email, password);
    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      shake();
      return;
    }

    setErrors({});
    setLoading(true);
    Keyboard.dismiss();

    try {
      // Call the real backend API via useAuth
      // On success: tokens are stored in AsyncStorage automatically
      // AppNavigator reads isLoggedIn from useAuth and switches to
      // the Main tabs — no manual navigation needed here
      await login(email.trim(), password);

    } catch (err) {
      // Show the error message from the backend
      setErrors({
        general: err instanceof Error
          ? err.message
          : 'Sign in failed. Please check your connection and try again.',
      });
      shake();
    } finally {
      setLoading(false);
    }
  }, [email, password, shake, login]);

  // ─────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────
  return (
    // Dismiss keyboard when tapping anywhere outside an input
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <SafeAreaView style={styles.safe} edges={['top','bottom']}>
        <KeyboardAvoidingView
          style={styles.kav}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <LinearGradient
              colors={[Colors.bgDark, '#0F2219', Colors.bgDark]}
              style={styles.container}
            >

              {/* ── Back button ──────────────────────────── */}
              <TouchableOpacity
                style={styles.backBtn}
                onPress={() => navigation.goBack()}
                activeOpacity={0.7}
              >
                <Ionicons name="arrow-back" size={18} color={Colors.textMuted} />
              </TouchableOpacity>

              {/* ── Logo ─────────────────────────────────── */}
              <View style={styles.logoWrap}>
                <View style={styles.logoCircle}>
                  <Ionicons name="leaf-outline" size={22} color={Colors.bgDark} />
                </View>
                <Text style={styles.logoText}>MindLink</Text>
              </View>

              {/* ── Headline ─────────────────────────────── */}
              <Text style={styles.headline}>
                Welcome{'\n'}
                <Text style={styles.headlineAccent}>back</Text>
              </Text>
              <Text style={styles.subheadline}>
                Sign in to continue your wellness journey.
              </Text>

              {/* ── General error ────────────────────────── */}
              {errors.general ? (
                <View style={styles.generalError}>
                  <Ionicons name="alert-circle" size={14} color={Colors.error} />
                  <Text style={styles.generalErrorText}>{errors.general}</Text>
                </View>
              ) : null}

              {/* ── Form ─────────────────────────────────── */}
              <Animated.View
                style={[
                  styles.form,
                  { transform: [{ translateX: shakeAnim }] },
                ]}
              >
                <FormInput
                  label="Email address"
                  value={email}
                  onChangeText={t => { setEmail(t); setErrors(e => ({ ...e, email: undefined })); }}
                  placeholder="you@example.com"
                  error={errors.email}
                  icon="mail-outline"
                  keyboardType="email-address"
                  returnKeyType="next"
                  onSubmitEditing={() => passwordRef.current?.focus()}
                  autoCapitalize="none"
                />

                <FormInput
                  label="Password"
                  value={password}
                  onChangeText={t => { setPassword(t); setErrors(e => ({ ...e, password: undefined })); }}
                  placeholder="Your password"
                  error={errors.password}
                  icon="lock-closed-outline"
                  secureEntry
                  returnKeyType="done"
                  onSubmitEditing={handleSignIn}
                  inputRef={passwordRef}
                />

                {/* Forgot password */}
                <TouchableOpacity
                  style={styles.forgotBtn}
                  activeOpacity={0.7}
                  onPress={() => {
                    // TODO: navigate to ForgotPassword screen
                    setErrors({ general: 'Password reset coming soon!' });
                  }}
                >
                  <Text style={styles.forgotText}>Forgot your password?</Text>
                </TouchableOpacity>
              </Animated.View>

              {/* ── Sign in button ────────────────────────── */}
              <TouchableOpacity
                style={[styles.signInBtn, isLoading && styles.signInBtnLoading]}
                onPress={handleSignIn}
                disabled={isLoading}
                activeOpacity={0.85}
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color={Colors.bgDark} />
                ) : (
                  <>
                    <Ionicons name="log-in-outline" size={18} color={Colors.bgDark} />
                    <Text style={styles.signInBtnText}>Sign in</Text>
                  </>
                )}
              </TouchableOpacity>

              {/* ── Divider ───────────────────────────────── */}
              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or continue with</Text>
                <View style={styles.dividerLine} />
              </View>

              {/* ── OAuth buttons ─────────────────────────── */}
              <View style={styles.oauthRow}>
                <OAuthButton
                  label="Google"
                  icon="logo-google"
                  onPress={() => setErrors({ general: 'Google sign-in coming soon!' })}
                />
                <OAuthButton
                  label="Apple"
                  icon="logo-apple"
                  onPress={() => setErrors({ general: 'Apple sign-in coming soon!' })}
                />
              </View>

              {/* ── Sign up link ──────────────────────────── */}
              <View style={styles.signUpRow}>
                <Text style={styles.signUpText}>Don't have an account? </Text>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => navigation.navigate('Welcome')}
                >
                  <Text style={styles.signUpLink}>Get started free</Text>
                </TouchableOpacity>
              </View>

              {/* ── Privacy note ──────────────────────────── */}
              <Text style={styles.privacyNote}>
                Your data is encrypted and stored only on your device.{'\n'}
                MindLink never sells your information.
              </Text>

            </LinearGradient>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </TouchableWithoutFeedback>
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
  kav: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  container: {
    flex:            1,
    paddingHorizontal: Spacing.screenPadding,
    paddingTop:       Spacing.md,
    paddingBottom:    Spacing.xl,
  },

  // ── Back button ───────────────────────────────────────────
  backBtn: {
    width:          36,
    height:         36,
    borderRadius:   18,
    backgroundColor: Colors.bgInput,
    borderWidth:    1,
    borderColor:    Colors.border,
    alignItems:     'center',
    justifyContent: 'center',
    marginBottom:   Spacing.lg,
    alignSelf:      'flex-start',
  },

  // ── Logo ──────────────────────────────────────────────────
  logoWrap: {
    flexDirection:  'row',
    alignItems:     'center',
    gap:            Spacing.sm,
    marginBottom:   Spacing.lg,
  },
  logoCircle: {
    width:          38,
    height:         38,
    borderRadius:   19,
    backgroundColor: Colors.teal,
    alignItems:     'center',
    justifyContent: 'center',
  },
  logoText: {
    fontFamily: Typography.serif,
    fontSize:   Typography.sizes.xl,
    color:      Colors.textPrimary,
  },

  // ── Headline ──────────────────────────────────────────────
  headline: {
    fontFamily:   Typography.serif,
    fontSize:     Typography.sizes.hero,
    color:        Colors.textPrimary,
    lineHeight:   46,
    marginBottom: Spacing.xs,
  },
  headlineAccent: {
    fontFamily: Typography.serifItalic,
    color:      Colors.teal,
  },
  subheadline: {
    fontFamily:   Typography.sans,
    fontSize:     Typography.sizes.md,
    color:        Colors.textMuted,
    marginBottom: Spacing.lg,
    lineHeight:   22,
  },

  // ── General error ─────────────────────────────────────────
  generalError: {
    flexDirection:   'row',
    alignItems:      'flex-start',
    gap:             Spacing.xs,
    backgroundColor: 'rgba(226,75,74,0.10)',
    borderWidth:     1,
    borderColor:     'rgba(226,75,74,0.35)',
    borderRadius:    BorderRadius.sm,
    padding:         Spacing.sm + 2,
    marginBottom:    Spacing.md,
  },
  generalErrorText: {
    fontFamily: Typography.sans,
    fontSize:   Typography.sizes.sm,
    color:      Colors.error,
    flex:       1,
    lineHeight: 18,
  },

  // ── Form ──────────────────────────────────────────────────
  form: {
    marginBottom: Spacing.sm,
  },
  forgotBtn: {
    alignSelf:    'flex-end',
    paddingTop:   Spacing.xs,
    paddingBottom: Spacing.sm,
  },
  forgotText: {
    fontFamily: Typography.sans,
    fontSize:   Typography.sizes.sm,
    color:      Colors.tealLight,
  },

  // ── Sign in button ────────────────────────────────────────
  signInBtn: {
    flexDirection:   'row',
    alignItems:      'center',
    justifyContent:  'center',
    gap:             Spacing.xs,
    backgroundColor: Colors.teal,
    borderRadius:    BorderRadius.md,
    paddingVertical: 15,
    marginBottom:    Spacing.md,
  },
  signInBtnLoading: {
    opacity: 0.7,
  },
  signInBtnText: {
    fontFamily: Typography.sansMedium,
    fontSize:   Typography.sizes.md,
    color:      Colors.bgDark,
  },

  // ── Divider ───────────────────────────────────────────────
  dividerRow: {
    flexDirection:  'row',
    alignItems:     'center',
    gap:            Spacing.sm,
    marginBottom:   Spacing.md,
  },
  dividerLine: {
    flex:            1,
    height:          1,
    backgroundColor: Colors.borderLight,
  },
  dividerText: {
    fontFamily: Typography.sans,
    fontSize:   Typography.sizes.xs,
    color:      Colors.textFaint,
  },

  // ── OAuth ─────────────────────────────────────────────────
  oauthRow: {
    flexDirection: 'row',
    gap:           Spacing.sm,
    marginBottom:  Spacing.lg,
  },

  // ── Sign up link ──────────────────────────────────────────
  signUpRow: {
    flexDirection:  'row',
    justifyContent: 'center',
    alignItems:     'center',
    marginBottom:   Spacing.md,
  },
  signUpText: {
    fontFamily: Typography.sans,
    fontSize:   Typography.sizes.sm,
    color:      Colors.textMuted,
  },
  signUpLink: {
    fontFamily: Typography.sansMedium,
    fontSize:   Typography.sizes.sm,
    color:      Colors.teal,
  },

  // ── Privacy note ──────────────────────────────────────────
  privacyNote: {
    fontFamily: Typography.sans,
    fontSize:   Typography.sizes.xs,
    color:      Colors.textFaint,
    textAlign:  'center',
    lineHeight: 18,
  },
});

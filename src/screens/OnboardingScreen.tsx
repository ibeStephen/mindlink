// ─────────────────────────────────────────────────────────────
// src/screens/OnboardingScreen.tsx
//
// A 4-step onboarding flow that:
//   Step 1 — "What brings you to MindLink?" (multi-select)
//   Step 2 — "How are you feeling lately?" (single-select)
//   Step 3 — "Set your daily reminder time"
//   Step 4 — Meet Mia + enable notifications
//
// Key concepts used here:
//   • useState  — stores data that can change (selected options, step)
//   • useRef    — controls animations without re-rendering
//   • Animated  — React Native's built-in animation system
//   • ScrollView — makes content scrollable on small screens
// ─────────────────────────────────────────────────────────────

import React, { useState, useRef, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  ScrollView, Animated, Dimensions, KeyboardAvoidingView,
  TextInput, ActivityIndicator, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { StackNavigationProp } from '@react-navigation/stack';
import { AuthStackParamList } from '../navigation/AppNavigator';
import { Colors, Typography, Spacing, BorderRadius } from '../theme';
import { useAuth } from '../hooks/useAuth';

// ── Screen dimensions — used for layout calculations ─────────
const { width: SCREEN_W } = Dimensions.get('window');

// ── Types ────────────────────────────────────────────────────
type Props = {
  navigation: StackNavigationProp<AuthStackParamList, 'Onboarding'>;
};

// ─────────────────────────────────────────────────────────────
// DATA — all the content for each step lives here as constants
// Makes it easy to add/edit options without touching the layout
// ─────────────────────────────────────────────────────────────

// Step 1 — Reasons for using MindLink (multi-select)
const REASONS = [
  { id: 'anxiety',   label: 'Anxiety & stress',       sub: 'Daily worry, panic, overwhelm',      icon: 'pulse-outline'         },
  { id: 'mood',      label: 'Low mood / depression',   sub: 'Feeling flat, withdrawn, sad',        icon: 'cloudy-night-outline'  },
  { id: 'lonely',    label: 'Loneliness',              sub: 'Disconnected, isolated',              icon: 'people-outline'        },
  { id: 'sleep',     label: 'Sleep problems',          sub: 'Insomnia, poor rest',                 icon: 'moon-outline'          },
  { id: 'trauma',    label: 'Processing trauma',       sub: 'Past events affecting the present',   icon: 'shield-outline'        },
  { id: 'wellness',  label: 'General wellness',        sub: 'Build healthy daily habits',          icon: 'sunny-outline'         },
];

// Step 2 — How the user currently feels (single-select)
const MOODS = [
  { id: 'terrible',  emoji: '😞', label: 'Struggling',   color: '#E24B4A' },
  { id: 'low',       emoji: '😔', label: 'Not great',    color: '#BA7517' },
  { id: 'okay',      emoji: '😐', label: 'Okay-ish',     color: '#5DCAA5' },
  { id: 'good',      emoji: '🙂', label: 'Pretty good',  color: '#1D9E75' },
  { id: 'great',     emoji: '😊', label: 'Great!',       color: '#1D9E75' },
];

// Step 3 — Reminder options
const REMINDERS = [
  { id: 'morning',   label: 'Morning check-in',    time: '8:00 AM',  icon: 'sunny-outline'     },
  { id: 'midday',    label: 'Midday check-in',     time: '12:00 PM', icon: 'partly-sunny-outline' },
  { id: 'evening',   label: 'Evening wind-down',   time: '9:00 PM',  icon: 'moon-outline'      },
  { id: 'meds',      label: 'Medication reminder', time: '9:00 AM',  icon: 'medical-outline'   },
];

// Total number of onboarding steps — now 5 (added account creation)
const TOTAL_STEPS = 5;

// ─────────────────────────────────────────────────────────────
// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────
export default function OnboardingScreen({ navigation }: Props) {

  // ── State — data that changes as user taps ───────────────
  const [step, setStep]               = useState(0);
  const [selectedReasons, setReasons] = useState<string[]>([]);
  const [selectedMood, setMood]       = useState<string>('');
  const [activeReminders, setReminders] = useState<string[]>(['morning', 'meds']);

  // ── Step 4 — account creation fields ────────────────────
  const [name,     setName]     = useState('');
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [showPw,   setShowPw]   = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // ── Auth context ─────────────────────────────────────────
  const { register } = useAuth();

  // ── Animation for step transitions ──────────────────────
  const slideX = useRef(new Animated.Value(0)).current;

  // Animate to the next step (slide left out, slide right in)
  const animateToStep = useCallback((nextStep: number) => {
    Animated.sequence([
      Animated.timing(slideX, {
        toValue: -SCREEN_W,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setStep(nextStep);
      slideX.setValue(SCREEN_W);
      Animated.timing(slideX, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }).start();
    });
  }, [slideX]);

  // ── Navigation handlers ──────────────────────────────────
  const handleNext = useCallback(async () => {
    if (step < TOTAL_STEPS - 1) {
      animateToStep(step + 1);
      return;
    }

    // ── Last step (step 4) — create the account ──────────
    // Validate inputs
    if (!name.trim() || name.trim().length < 2) {
      Alert.alert('Name required', 'Please enter your full name.');
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      Alert.alert('Invalid email', 'Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Password too short', 'Password must be at least 6 characters.');
      return;
    }

    setIsSaving(true);
    try {
      // Build reminder preferences from step 3 selections
      const reminders = {
        morning: activeReminders.includes('morning'),
        meds:    activeReminders.includes('meds'),
        evening: activeReminders.includes('evening'),
        weekly:  true,
      };

      // Call the real backend — creates user + returns JWT tokens
      // AuthProvider stores the tokens and sets isLoggedIn = true
      // AppNavigator then automatically switches to the Main tabs
      await register(name.trim(), email.trim(), password, {
        completed:   true,
        reasons:     selectedReasons,
        initialMood: selectedMood,
        reminders,
      });

      // No navigation needed — AppNavigator handles it automatically

    } catch (err) {
      Alert.alert(
        'Registration failed',
        err instanceof Error ? err.message : 'Something went wrong. Please try again.',
      );
    } finally {
      setIsSaving(false);
    }
  }, [step, animateToStep, name, email, password,
      selectedReasons, selectedMood, activeReminders, register]);

  const handleBack = () => {
    if (step > 0) animateToStep(step - 1);
    else navigation.goBack();
  };

  // ── Multi-select toggle helper (for Step 1) ──────────────
  const toggleReason = (id: string) => {
    setReasons(prev =>
      prev.includes(id)
        ? prev.filter(r => r !== id) // remove if already selected
        : [...prev, id]              // add if not selected
    );
  };

  // ── Toggle reminder helper (for Step 3) ─────────────────
  const toggleReminder = (id: string) => {
    setReminders(prev =>
      prev.includes(id)
        ? prev.filter(r => r !== id)
        : [...prev, id]
    );
  };

  // ── Can the user proceed? ────────────────────────────────
  const canProceed =
    (step === 0 && selectedReasons.length > 0) ||
    (step === 1 && selectedMood !== '')         ||
    step === 2 ||  // reminders — always ok
    step === 3 ||  // Mia intro — always ok
    step === 4;    // account creation — validated on submit

  // ─────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safe} edges={['top','bottom']}>
      <LinearGradient
        colors={[Colors.bgDark, '#0F2219', Colors.bgDark]}
        style={styles.outer}
      >

        {/* ── Top nav: back arrow + step dots ──────────────── */}
        <View style={styles.topNav}>
          <TouchableOpacity onPress={handleBack} style={styles.backBtn} activeOpacity={0.7}>
            <Ionicons name="arrow-back" size={20} color={Colors.textMuted} />
          </TouchableOpacity>

          {/* Progress dots — filled = complete, wide = current */}
          <View style={styles.dotsRow}>
            {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
              <View
                key={i}
                style={[
                  styles.dot,
                  i < step  && styles.dotDone,
                  i === step && styles.dotActive,
                ]}
              />
            ))}
          </View>

          {/* Spacer to balance the back button */}
          <View style={{ width: 36 }} />
        </View>

        <KeyboardAvoidingView style={styles.kav} behavior="padding">
        {/* ── Animated step content ────────────────────────── */}
        <Animated.View
          style={[styles.content, { transform: [{ translateX: slideX }] }]}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >

            {/* ════ STEP 0 — Reasons ════════════════════════ */}
            {step === 0 && (
              <View>
                <Text style={styles.stepQuestion}>
                  What brings you to{'\n'}
                  <Text style={styles.accent}>MindLink?</Text>
                </Text>
                <Text style={styles.stepHint}>Select all that apply · step 1 of {TOTAL_STEPS}</Text>

                <View style={styles.optionsList}>
                  {REASONS.map((reason) => {
                    const isSelected = selectedReasons.includes(reason.id);
                    return (
                      <TouchableOpacity
                        key={reason.id}
                        style={[styles.optionRow, isSelected && styles.optionRowSelected]}
                        onPress={() => toggleReason(reason.id)}
                        activeOpacity={0.8}
                      >
                        {/* Icon */}
                        <View style={[
                          styles.optionIcon,
                          isSelected && { backgroundColor: Colors.teal + '30' }
                        ]}>
                          <Ionicons
                            name={reason.icon as never}
                            size={18}
                            color={isSelected ? Colors.teal : Colors.textMuted}
                          />
                        </View>

                        {/* Label + sub */}
                        <View style={styles.optionText}>
                          <Text style={[
                            styles.optionLabel,
                            isSelected && { color: Colors.textPrimary }
                          ]}>
                            {reason.label}
                          </Text>
                          <Text style={styles.optionSub}>{reason.sub}</Text>
                        </View>

                        {/* Checkmark circle */}
                        <View style={[
                          styles.checkCircle,
                          isSelected && styles.checkCircleFilled,
                        ]}>
                          {isSelected && (
                            <Ionicons name="checkmark" size={10} color={Colors.bgDark} />
                          )}
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {/* ════ STEP 1 — Mood ═══════════════════════════ */}
            {step === 1 && (
              <View>
                <Text style={styles.stepQuestion}>
                  How have you been{'\n'}feeling{' '}
                  <Text style={styles.accent}>lately?</Text>
                </Text>
                <Text style={styles.stepHint}>Choose the closest match · step 2 of {TOTAL_STEPS}</Text>

                <View style={styles.moodsGrid}>
                  {MOODS.map((mood) => {
                    const isSelected = selectedMood === mood.id;
                    return (
                      <TouchableOpacity
                        key={mood.id}
                        style={[
                          styles.moodCard,
                          isSelected && {
                            borderColor: mood.color,
                            backgroundColor: mood.color + '18',
                          },
                        ]}
                        onPress={() => setMood(mood.id)}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.moodEmoji}>{mood.emoji}</Text>
                        <Text style={[
                          styles.moodLabel,
                          isSelected && { color: mood.color }
                        ]}>
                          {mood.label}
                        </Text>
                        {isSelected && (
                          <View style={[styles.moodDot, { backgroundColor: mood.color }]} />
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Reassurance text */}
                <View style={styles.reassureBox}>
                  <Ionicons name="lock-closed-outline" size={12} color={Colors.textMuted} />
                  <Text style={styles.reassureText}>
                    Your answers are private and encrypted. Only you can see them.
                  </Text>
                </View>
              </View>
            )}

            {/* ════ STEP 2 — Reminders ═══════════════════════ */}
            {step === 2 && (
              <View>
                <Text style={styles.stepQuestion}>
                  Set up your{'\n'}
                  <Text style={styles.accent}>daily reminders</Text>
                </Text>
                <Text style={styles.stepHint}>Toggle on the ones you want · step 3 of {TOTAL_STEPS}</Text>

                <View style={styles.remindersList}>
                  {REMINDERS.map((reminder) => {
                    const isOn = activeReminders.includes(reminder.id);
                    return (
                      <View key={reminder.id} style={styles.reminderRow}>
                        {/* Icon */}
                        <View style={[
                          styles.reminderIcon,
                          { backgroundColor: isOn ? Colors.teal + '20' : Colors.bgInput }
                        ]}>
                          <Ionicons
                            name={reminder.icon as never}
                            size={16}
                            color={isOn ? Colors.teal : Colors.textMuted}
                          />
                        </View>

                        {/* Label + time */}
                        <View style={styles.reminderText}>
                          <Text style={styles.reminderLabel}>{reminder.label}</Text>
                          <Text style={styles.reminderTime}>{reminder.time}</Text>
                        </View>

                        {/* Toggle switch — simple custom design */}
                        <TouchableOpacity
                          style={[styles.toggle, isOn && styles.toggleOn]}
                          onPress={() => toggleReminder(reminder.id)}
                          activeOpacity={0.8}
                        >
                          <View style={[styles.toggleKnob, isOn && styles.toggleKnobOn]} />
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>

                <Text style={styles.reminderNote}>
                  You can change these any time in your profile settings.
                </Text>
              </View>
            )}

            {/* ════ STEP 3 — Meet Mia ══════════════════════ */}
            {step === 3 && (
              <View style={styles.miaWrap}>
                {/* Mia avatar */}
                <View style={styles.miaAvatarRing}>
                  <View style={styles.miaAvatar}>
                    <Text style={styles.miaAvatarText}>M</Text>
                  </View>
                </View>

                <Text style={styles.stepQuestion}>
                  Meet{' '}
                  <Text style={styles.accent}>Mia</Text>
                  {'\n'}your AI companion
                </Text>

                {/* Mia's first message bubble */}
                <View style={styles.miaBubble}>
                  <View style={styles.miaBubbleTop}>
                    <View style={styles.miaBubbleAvatar}>
                      <Text style={{ color: Colors.bgDark, fontSize: 10 }}>M</Text>
                    </View>
                    <Text style={styles.miaBubbleName}>Mia</Text>
                    <View style={styles.onlineDot} />
                  </View>
                  <Text style={styles.miaBubbleText}>
                    Hi! I'm Mia, your personal AI wellness guide.
                    {'\n\n'}
                    I'm here every day to listen, help you process your feelings,
                    guide breathing exercises, and celebrate your progress.
                    {'\n\n'}
                    <Text style={{ color: Colors.tealLight }}>
                      You're not alone anymore. 💚
                    </Text>
                  </Text>
                </View>

                {/* What Mia can do — quick feature list */}
                <View style={styles.miaFeatures}>
                  {[
                    { icon: 'chatbubble-outline',  text: 'Chat any time — she always responds'  },
                    { icon: 'trending-up-outline',  text: 'Tracks your mood and sleep over time' },
                    { icon: 'alert-circle-outline', text: 'Crisis support if you ever need it'  },
                  ].map((f) => (
                    <View key={f.text} style={styles.miaFeatureRow}>
                      <View style={styles.miaFeatureIcon}>
                        <Ionicons name={f.icon as never} size={14} color={Colors.teal} />
                      </View>
                      <Text style={styles.miaFeatureText}>{f.text}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* ════ STEP 4 — Create your account ════════════ */}
            {step === 4 && (
              <View>
                <Text style={styles.stepQuestion}>
                  Create your{'\n'}
                  <Text style={styles.accent}>account</Text>
                </Text>
                <Text style={styles.stepHint}>
                  Your data is encrypted and private · step 5 of {TOTAL_STEPS}
                </Text>

                {/* Name */}
                <View style={styles.inputWrap}>
                  <Text style={styles.inputLabel}>Your name</Text>
                  <View style={styles.inputRow}>
                    <Ionicons name="person-outline" size={16} color={Colors.textFaint} style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="e.g. Amina Wanjiru"
                      placeholderTextColor={Colors.textFaint}
                      value={name}
                      onChangeText={setName}
                      autoCapitalize="words"
                      returnKeyType="next"
                      selectionColor={Colors.teal}
                    />
                  </View>
                </View>

                {/* Email */}
                <View style={styles.inputWrap}>
                  <Text style={styles.inputLabel}>Email address</Text>
                  <View style={styles.inputRow}>
                    <Ionicons name="mail-outline" size={16} color={Colors.textFaint} style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="you@example.com"
                      placeholderTextColor={Colors.textFaint}
                      value={email}
                      onChangeText={setEmail}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      returnKeyType="next"
                      selectionColor={Colors.teal}
                    />
                  </View>
                </View>

                {/* Password */}
                <View style={styles.inputWrap}>
                  <Text style={styles.inputLabel}>Password</Text>
                  <View style={styles.inputRow}>
                    <Ionicons name="lock-closed-outline" size={16} color={Colors.textFaint} style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      placeholder="At least 6 characters"
                      placeholderTextColor={Colors.textFaint}
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry={!showPw}
                      returnKeyType="done"
                      selectionColor={Colors.teal}
                    />
                    <TouchableOpacity
                      onPress={() => setShowPw(v => !v)}
                      style={styles.eyeBtn}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name={showPw ? 'eye-off-outline' : 'eye-outline'}
                        size={16}
                        color={Colors.textFaint}
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Privacy note */}
                <View style={styles.privacyRow}>
                  <Ionicons name="lock-closed-outline" size={11} color={Colors.textFaint} />
                  <Text style={styles.privacyText}>
                    Your entries are encrypted. MindLink never sells your data.
                  </Text>
                </View>
              </View>
            )}

          </ScrollView>
        </Animated.View>

        {/* ── Bottom CTA button ─────────────────────────────── */}
        <View style={styles.bottomArea}>
          <TouchableOpacity
            style={[
              styles.continueBtn,
              (!canProceed || isSaving) && styles.continueBtnDisabled,
            ]}
            onPress={handleNext}
            disabled={!canProceed || isSaving}
            activeOpacity={0.85}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color={Colors.bgDark} />
            ) : (
              <Text style={styles.continueBtnText}>
                {step === TOTAL_STEPS - 1 ? 'Create my account ✦' : 'Continue'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
        </KeyboardAvoidingView>

      </LinearGradient>
    </SafeAreaView>
  );
}

// ─────────────────────────────────────────────────────────────
// STYLES
// ─────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bgDark },
  outer: { flex: 1 },

  // ── Top nav ──────────────────────────────────────────────
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.screenPadding,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  backBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: Colors.tealFaint,
    alignItems: 'center', justifyContent: 'center',
  },
  dotsRow: { flexDirection: 'row', gap: 5, alignItems: 'center' },
  dot: {
    width: 6, height: 6, borderRadius: 3,
    backgroundColor: Colors.tealDark + '55',
  },
  dotDone:   { backgroundColor: Colors.tealDark },
  dotActive: { width: 16, borderRadius: 4, backgroundColor: Colors.teal },

  // ── Animated content area ─────────────────────────────────
  content:       { flex: 1 },
  scrollContent: { paddingHorizontal: Spacing.screenPadding, paddingTop: Spacing.md, paddingBottom: Spacing.xl },

  // ── Step headings ─────────────────────────────────────────
  stepQuestion: {
    fontFamily: Typography.serif,
    fontSize: 26,
    color: Colors.textPrimary,
    lineHeight: 34,
    marginBottom: 4,
  },
  accent: {
    fontFamily: Typography.serifItalic,
    color: Colors.teal,
  },
  stepHint: {
    fontFamily: Typography.sans,
    fontSize: Typography.sizes.sm,
    color: Colors.textMuted,
    marginBottom: Spacing.lg,
  },

  // ── Step 0 — Option rows ──────────────────────────────────
  optionsList:     { gap: Spacing.sm },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.bgInput,
    borderWidth: 1, borderColor: Colors.border,
    borderRadius: BorderRadius.md,
    padding: 12,
  },
  optionRowSelected: {
    backgroundColor: Colors.tealFaint,
    borderColor: Colors.teal,
  },
  optionIcon: {
    width: 34, height: 34, borderRadius: 10,
    backgroundColor: Colors.bgCard,
    alignItems: 'center', justifyContent: 'center',
  },
  optionText:  { flex: 1 },
  optionLabel: {
    fontFamily: Typography.sansMedium,
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
  },
  optionSub: {
    fontFamily: Typography.sans,
    fontSize: Typography.sizes.xs,
    color: Colors.textMuted,
    marginTop: 1,
  },
  checkCircle: {
    width: 20, height: 20, borderRadius: 10,
    borderWidth: 1.5, borderColor: Colors.teal,
    alignItems: 'center', justifyContent: 'center',
  },
  checkCircleFilled: { backgroundColor: Colors.teal, borderColor: Colors.teal },

  // ── Step 1 — Mood cards ───────────────────────────────────
  moodsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  moodCard: {
    width: (SCREEN_W - Spacing.screenPadding * 2 - Spacing.sm * 2) / 3,
    backgroundColor: Colors.bgInput,
    borderRadius: BorderRadius.md,
    borderWidth: 1, borderColor: Colors.border,
    alignItems: 'center',
    paddingVertical: 14,
    gap: 4,
  },
  moodEmoji: { fontSize: 26 },
  moodLabel: {
    fontFamily: Typography.sans,
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  moodDot: {
    width: 5, height: 5, borderRadius: 3,
    marginTop: 2,
  },
  reassureBox: {
    flexDirection: 'row',
    gap: 6, alignItems: 'flex-start',
    backgroundColor: Colors.bgInput,
    borderRadius: BorderRadius.sm,
    padding: 10,
  },
  reassureText: {
    fontFamily: Typography.sans,
    fontSize: Typography.sizes.xs,
    color: Colors.textMuted,
    flex: 1, lineHeight: 16,
  },

  // ── Step 2 — Reminders ────────────────────────────────────
  remindersList: { gap: Spacing.sm, marginBottom: Spacing.md },
  reminderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.bgInput,
    borderRadius: BorderRadius.md,
    borderWidth: 1, borderColor: Colors.border,
    padding: 12,
  },
  reminderIcon: {
    width: 32, height: 32, borderRadius: 9,
    alignItems: 'center', justifyContent: 'center',
  },
  reminderText: { flex: 1 },
  reminderLabel: {
    fontFamily: Typography.sansMedium,
    fontSize: Typography.sizes.sm,
    color: Colors.textPrimary,
  },
  reminderTime: {
    fontFamily: Typography.sans,
    fontSize: Typography.sizes.xs,
    color: Colors.textMuted,
    marginTop: 1,
  },
  // Custom toggle switch
  toggle: {
    width: 36, height: 20, borderRadius: 10,
    backgroundColor: Colors.tealDark + '44',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  toggleOn: { backgroundColor: Colors.teal },
  toggleKnob: {
    width: 16, height: 16, borderRadius: 8,
    backgroundColor: Colors.textMuted,
    alignSelf: 'flex-start',
  },
  toggleKnobOn: {
    backgroundColor: Colors.bgDark,
    alignSelf: 'flex-end',
  },
  reminderNote: {
    fontFamily: Typography.sans,
    fontSize: Typography.sizes.xs,
    color: Colors.textFaint,
    textAlign: 'center',
  },

  // ── Step 3 — Meet Mia ─────────────────────────────────────
  miaWrap: { alignItems: 'center' },
  miaAvatarRing: {
    width: 80, height: 80, borderRadius: 40,
    borderWidth: 1, borderColor: Colors.teal,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  miaAvatar: {
    width: 60, height: 60, borderRadius: 30,
    backgroundColor: Colors.teal,
    alignItems: 'center', justifyContent: 'center',
  },
  miaAvatarText: {
    fontFamily: Typography.serif,
    fontSize: 28, color: Colors.bgDark,
  },
  miaBubble: {
    width: '100%',
    backgroundColor: Colors.bgCard,
    borderRadius: BorderRadius.lg,
    borderWidth: 1, borderColor: Colors.border,
    padding: 14,
    marginTop: Spacing.md,
    marginBottom: Spacing.md,
  },
  miaBubbleTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 10,
  },
  miaBubbleAvatar: {
    width: 24, height: 24, borderRadius: 12,
    backgroundColor: Colors.teal,
    alignItems: 'center', justifyContent: 'center',
  },
  miaBubbleName: {
    fontFamily: Typography.sansMedium,
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    flex: 1,
  },
  onlineDot: {
    width: 7, height: 7, borderRadius: 4,
    backgroundColor: Colors.teal,
  },
  miaBubbleText: {
    fontFamily: Typography.sans,
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  miaFeatures:    { width: '100%', gap: Spacing.sm },
  miaFeatureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.bgInput,
    borderRadius: BorderRadius.sm,
    borderWidth: 1, borderColor: Colors.border,
    padding: 10,
  },
  miaFeatureIcon: {
    width: 28, height: 28, borderRadius: 8,
    backgroundColor: Colors.tealFaint,
    alignItems: 'center', justifyContent: 'center',
  },
  miaFeatureText: {
    fontFamily: Typography.sans,
    fontSize: Typography.sizes.sm,
    color: Colors.textSecondary,
    flex: 1,
  },

  // ── Bottom button ─────────────────────────────────────────
  kav: { flex: 1 },
  bottomArea: {
    paddingHorizontal: Spacing.screenPadding,
    paddingBottom: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  continueBtn: {
    width: '100%',
    backgroundColor: Colors.teal,
    borderRadius: BorderRadius.md,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  continueBtnDisabled: {
    backgroundColor: Colors.tealDark,
    opacity: 0.5,
  },
  continueBtnText: {
    fontFamily: Typography.sansMedium,
    fontSize: Typography.sizes.md,
    color: Colors.bgDark,
  },

  // ── Step 4 — Account creation inputs ─────────────────────
  inputWrap: {
    marginBottom: Spacing.md,
  },
  inputLabel: {
    fontFamily: Typography.sans,
    fontSize: Typography.sizes.xs,
    color: Colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.7,
    marginBottom: Spacing.xs,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.bgInput,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  inputIcon: {
    paddingHorizontal: 12,
    paddingVertical: 14,
  },
  input: {
    flex: 1,
    fontFamily: Typography.sans,
    fontSize: Typography.sizes.md,
    color: Colors.textPrimary,
    paddingVertical: 14,
    paddingRight: 12,
  },
  eyeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 14,
  },
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: Spacing.sm,
  },
  privacyText: {
    fontFamily: Typography.sans,
    fontSize: Typography.sizes.xs,
    color: Colors.textFaint,
    flex: 1,
    lineHeight: 16,
  },
});

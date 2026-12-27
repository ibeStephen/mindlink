// ─────────────────────────────────────────────────────────────
// src/screens/HomeScreen.tsx — dashboard (live data from the backend)
// ─────────────────────────────────────────────────────────────
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, Animated, Dimensions, TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect, NavigationProp } from '@react-navigation/native';
import { Colors, Typography, Spacing, BorderRadius } from '../theme';
import { useAuth } from '../hooks/useAuth';
import { moodAPI, medicationAPI } from '../services/api';
import { localDateISO, time12h, toWeekPoints, emptyWeek, WeekPoint } from '../utils/date';
import type { AppParamList } from '../navigation/AppNavigator';

const { width: SCREEN_W } = Dimensions.get('window');
const BAR_MAX_H = 50;

type FeatureId = 'MoodTracker' | 'Journal' | 'Sleep' | 'Medication';
type Feature = { id: FeatureId; title: string; sub: string; icon: string; accent: string; bg: string; border: string };

const MOODS = [
  { id: 'calm',    label: 'Calm',    level: 4 },
  { id: 'happy',   label: 'Happy',   level: 5 },
  { id: 'anxious', label: 'Anxious', level: 2 },
  { id: 'tired',   label: 'Tired',   level: 2 },
];

const greetingFor = (d = new Date()) => {
  const h = d.getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

function FeatureCard({ feat, onPress }: { feat: Feature; onPress: () => void }) {
  const cardW = (SCREEN_W - Spacing.screenPadding * 2 - Spacing.sm) / 2;
  return (
    <TouchableOpacity
      style={[styles.featCard, { width: cardW, backgroundColor: feat.bg, borderColor: feat.border }]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <View style={[styles.featIconWrap, { backgroundColor: feat.accent + '20' }]}>
        <Ionicons name={feat.icon as never} size={18} color={feat.accent} />
      </View>
      <Text style={[styles.featTitle, { color: feat.accent }]}>{feat.title}</Text>
      <Text style={[styles.featSub, { color: feat.accent + 'AA' }]}>{feat.sub}</Text>
      <View style={[styles.featCorner, { backgroundColor: feat.accent }]} />
    </TouchableOpacity>
  );
}

export default function HomeScreen() {
  const navigation = useNavigation<NavigationProp<AppParamList>>();
  const { user, refreshUser } = useAuth();
  const firstName = user?.name?.split(' ')[0] ?? '';

  const [greeting]                   = useState(greetingFor);
  const [activeMood, setActiveMood]  = useState('calm');
  const [moodSaved, setMoodSaved]    = useState(false);
  const [savingMood, setSavingMood]  = useState(false);
  const [miaInput, setMiaInput]      = useState('');
  const [hasNotif, setHasNotif]      = useState(true);
  const [chartData, setChartData]    = useState<WeekPoint[]>(emptyWeek);
  const [medSub, setMedSub]          = useState('Reminders & doses');
  const lastLoggedId = useRef<string | null>(null);

  const heroAnim     = useRef(new Animated.Value(0)).current;
  const miaAnim      = useRef(new Animated.Value(0)).current;
  const featuresAnim = useRef(new Animated.Value(0)).current;
  const chartAnim    = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.stagger(120, [heroAnim, miaAnim, featuresAnim, chartAnim].map(v =>
      Animated.timing(v, { toValue: 1, duration: 400, useNativeDriver: true })
    )).start();
  }, [heroAnim, miaAnim, featuresAnim, chartAnim]);

  const loadStats = useCallback(() => {
    moodAPI.getStats().then(s => setChartData(toWeekPoints(s.weekData))).catch(() => undefined);
  }, []);

  // Refresh every time the Home tab comes into view (e.g. after logging a mood elsewhere)
  useFocusEffect(useCallback(() => {
    loadStats();
    Promise.all([medicationAPI.getAll(), medicationAPI.getTodayDoses()])
      .then(([meds, doses]) => {
        const due = meds
          .filter(m => m.frequency !== 'as_needed')
          .reduce((n, m) => n + (m.frequency === 'twice_daily' ? 2 : 1), 0);
        if (meds.length === 0) setMedSub('Add a medication');
        else if (due === 0) setMedSub('As-needed only');
        else setMedSub(doses.length >= due ? 'All done today ✓' : `${due - doses.length} due today`);
      })
      .catch(() => undefined);
  }, [loadStats]));

  const features: Feature[] = [
    { id: 'MoodTracker', title: 'Mood tracker', sub: '7-day insights',    icon: 'trending-up-outline', accent: Colors.teal, bg: '#0E2219', border: 'rgba(29,158,117,0.19)' },
    { id: 'Journal',     title: 'Journal',      sub: "Today's entry",     icon: 'book-outline',        accent: '#378ADD',   bg: '#0C1B2A', border: 'rgba(24,95,165,0.19)' },
    { id: 'Sleep',       title: 'Sleep health', sub: 'Wind-down routine', icon: 'moon-outline',        accent: '#639922',   bg: '#111C10', border: 'rgba(59,109,17,0.19)' },
    { id: 'Medication',  title: 'Medication',   sub: medSub,              icon: 'medical-outline',     accent: '#BA7517',   bg: '#1E1608', border: 'rgba(133,79,11,0.19)' },
  ];

  // Tapping a mood chip logs it. Tapping another replaces it (no duplicate logs).
  const handleMoodSelect = useCallback(async (mood: typeof MOODS[number]) => {
    if (savingMood) return;
    setActiveMood(mood.id);
    setMoodSaved(false);
    setSavingMood(true);
    try {
      if (lastLoggedId.current) await moodAPI.delete(lastLoggedId.current).catch(() => undefined);
      const log = await moodAPI.log(mood.level, `Felt ${mood.label.toLowerCase()}`, localDateISO(), time12h());
      lastLoggedId.current = log._id;
      setMoodSaved(true);
      loadStats();
      refreshUser();            // streak may have changed
    } catch {
      /* not critical — the chip stays selected */
    } finally {
      setSavingMood(false);
    }
  }, [savingMood, loadStats, refreshUser]);

  const sendToMia = useCallback(() => {
    const text = miaInput.trim();
    if (!text) return;
    setMiaInput('');
    navigation.navigate('Chat', { initialMessage: text });
  }, [miaInput, navigation]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">

        <View style={styles.nav}>
          <View style={styles.navLogo}>
            <View style={styles.navLogoMark}><Ionicons name="leaf-outline" size={16} color={Colors.bgDark} /></View>
            <Text style={styles.navWordmark}>MindLink</Text>
          </View>
          <TouchableOpacity style={styles.bellBtn} onPress={() => setHasNotif(false)} activeOpacity={0.7}>
            <Ionicons name="notifications-outline" size={20} color={Colors.textMuted} />
            {hasNotif && <View style={styles.bellDot} />}
          </TouchableOpacity>
        </View>

        <Animated.View style={{ opacity: heroAnim }}>
          <LinearGradient colors={['#0F2219', Colors.bgDark]} style={styles.hero}>
            <View style={styles.heroRing1} />
            <View style={styles.heroRing2} />
            <Text style={styles.heroGreeting}>{greeting}{firstName ? `, ${firstName}` : ''}</Text>
            <Text style={styles.heroHeadline}>
              How are you feeling{'\n'}<Text style={styles.heroAccent}>today?</Text>
            </Text>
            <View style={styles.moodRow}>
              {MOODS.map(mood => {
                const active = activeMood === mood.id;
                return (
                  <TouchableOpacity
                    key={mood.id}
                    style={[styles.moodChip, active && styles.moodChipActive]}
                    onPress={() => handleMoodSelect(mood)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.moodChipText, active && styles.moodChipTextActive]}>{mood.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {moodSaved && <Text style={styles.savedNote}>Saved to your mood log ✓</Text>}
            <View style={styles.streakRow}>
              <View style={styles.streakIcon}><Ionicons name="star" size={10} color={Colors.teal} /></View>
              <Text style={styles.streakText}>
                <Text style={styles.streakNum}>{user?.streak?.current ?? 0}-day</Text> wellness streak
              </Text>
            </View>
          </LinearGradient>
        </Animated.View>

        <Animated.View style={[styles.section, { opacity: miaAnim }]}>
          <Text style={styles.sectionLabel}>Your AI companion</Text>
          <View style={styles.miaCard}>
            <View style={styles.miaTop}>
              <View style={styles.miaAvatar}><Text style={styles.miaAvatarLetter}>M</Text></View>
              <View style={styles.miaInfo}>
                <Text style={styles.miaName}>Mia · AI Wellness Guide</Text>
                <View style={styles.miaStatusRow}>
                  <View style={styles.onlineDot} />
                  <Text style={styles.miaStatus}>Here for you</Text>
                </View>
              </View>
            </View>
            <View style={styles.miaBubble}>
              <Text style={styles.miaBubbleText}>
                {greeting}{firstName ? `, ${firstName}` : ''}! 👋{'\n\n'}
                I'm here whenever you want to talk. Tap a mood above, or tell me what's on your mind.
              </Text>
            </View>
            <View style={styles.quickReplies}>
              {["I'm feeling anxious", 'Had a good day', "Can't sleep"].map(reply => (
                <TouchableOpacity key={reply} style={styles.quickChip} onPress={() => setMiaInput(reply)} activeOpacity={0.7}>
                  <Text style={styles.quickChipText}>{reply}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.miaInputRow}>
              <TextInput
                style={styles.miaInput}
                placeholder="Message Mia..."
                placeholderTextColor={Colors.textFaint}
                value={miaInput}
                onChangeText={setMiaInput}
                selectionColor={Colors.teal}
                onSubmitEditing={sendToMia}
                returnKeyType="send"
              />
              <TouchableOpacity
                style={[styles.sendBtn, miaInput.length > 0 && styles.sendBtnActive]}
                onPress={sendToMia}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Send to Mia"
              >
                <Ionicons name="arrow-forward" size={16} color={miaInput.length > 0 ? Colors.bgDark : Colors.textFaint} />
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>

        <Animated.View style={[styles.section, { opacity: featuresAnim }]}>
          <Text style={styles.sectionLabel}>Your tools</Text>
          <View style={styles.featuresGrid}>
            <View style={styles.featuresRow}>
              {features.slice(0, 2).map(f => <FeatureCard key={f.id} feat={f} onPress={() => navigation.navigate(f.id)} />)}
            </View>
            <View style={styles.featuresRow}>
              {features.slice(2, 4).map(f => <FeatureCard key={f.id} feat={f} onPress={() => navigation.navigate(f.id)} />)}
            </View>
          </View>
        </Animated.View>

        <Animated.View style={[styles.section, { opacity: chartAnim }]}>
          <Text style={styles.sectionLabel}>Mood this week</Text>
          <View style={styles.chartCard}>
            <View style={styles.chartHeader}>
              <Text style={styles.chartTitle}>Last 7 days</Text>
              <Text style={styles.chartPeriod}>ending today</Text>
            </View>
            <View style={styles.chartBars}>
              {chartData.map(item => (
                <View key={item.date} style={styles.barCol}>
                  <View style={[
                    styles.bar,
                    { height: Math.max(4, (item.score / 100) * BAR_MAX_H) },
                    item.isToday ? styles.barToday : { backgroundColor: Colors.teal + '55' },
                  ]} />
                  <Text style={[styles.barDay, item.isToday && styles.barDayToday]}>{item.day}</Text>
                </View>
              ))}
            </View>
            <View style={styles.chartLegend}>
              <View style={[styles.legendDot, { backgroundColor: Colors.teal }]} />
              <Text style={styles.legendText}>Mood score · higher is better</Text>
            </View>
          </View>
        </Animated.View>

      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bgDark },
  scrollContent: { paddingBottom: Spacing.xl },
  nav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.screenPadding, paddingTop: Spacing.sm, paddingBottom: Spacing.sm },
  navLogo: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  navLogoMark: { width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.teal, alignItems: 'center', justifyContent: 'center' },
  navWordmark: { fontFamily: Typography.serif, fontSize: Typography.sizes.lg, color: Colors.textPrimary },
  bellBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.bgInput, borderWidth: 1, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center' },
  bellDot: { position: 'absolute', top: 7, right: 7, width: 7, height: 7, borderRadius: 4, backgroundColor: Colors.teal, borderWidth: 1.5, borderColor: Colors.bgDark },
  hero: { paddingHorizontal: Spacing.screenPadding, paddingTop: Spacing.lg, paddingBottom: Spacing.md, marginBottom: Spacing.md, overflow: 'hidden' },
  heroRing1: { position: 'absolute', width: 160, height: 160, borderRadius: 80, borderWidth: 1, borderColor: 'rgba(29,158,117,0.10)', right: -40, top: -40 },
  heroRing2: { position: 'absolute', width: 220, height: 220, borderRadius: 110, borderWidth: 1, borderColor: 'rgba(29,158,117,0.06)', right: -70, top: -70 },
  heroGreeting: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.teal, textTransform: 'uppercase', letterSpacing: 1.2, marginBottom: Spacing.xs },
  heroHeadline: { fontFamily: Typography.serif, fontSize: Typography.sizes.xxl, color: Colors.textPrimary, lineHeight: 36, marginBottom: Spacing.md },
  heroAccent: { fontFamily: Typography.serifItalic, color: Colors.teal },
  moodRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.sm, flexWrap: 'wrap' },
  moodChip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: BorderRadius.full, backgroundColor: Colors.bgInput, borderWidth: 1, borderColor: Colors.border },
  moodChipActive: { backgroundColor: Colors.teal, borderColor: Colors.teal },
  moodChipText: { fontFamily: Typography.sans, fontSize: Typography.sizes.sm, color: Colors.textMuted },
  moodChipTextActive: { fontFamily: Typography.sansMedium, color: Colors.bgDark },
  savedNote: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.tealLight, marginBottom: Spacing.sm },
  streakRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, marginTop: Spacing.xs },
  streakIcon: { width: 20, height: 20, borderRadius: 10, backgroundColor: Colors.tealFaint, alignItems: 'center', justifyContent: 'center' },
  streakText: { fontFamily: Typography.sans, fontSize: Typography.sizes.sm, color: Colors.textMuted },
  streakNum: { fontFamily: Typography.sansMedium, color: Colors.tealLight },
  section: { paddingHorizontal: Spacing.screenPadding, marginBottom: Spacing.md },
  sectionLabel: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 1, marginBottom: Spacing.sm },
  miaCard: { backgroundColor: Colors.bgCard, borderRadius: BorderRadius.lg, borderWidth: 1, borderColor: Colors.border, padding: Spacing.md },
  miaTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: Spacing.sm },
  miaAvatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: Colors.teal, alignItems: 'center', justifyContent: 'center' },
  miaAvatarLetter: { fontFamily: Typography.serif, fontSize: 16, color: Colors.bgDark },
  miaInfo: { flex: 1 },
  miaName: { fontFamily: Typography.sansMedium, fontSize: Typography.sizes.sm, color: Colors.textSecondary },
  miaStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 },
  onlineDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: Colors.teal },
  miaStatus: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textMuted },
  miaBubble: { backgroundColor: '#0F2219', borderRadius: BorderRadius.sm, borderTopLeftRadius: 2, padding: 12, marginBottom: Spacing.sm },
  miaBubbleText: { fontFamily: Typography.sans, fontSize: Typography.sizes.sm, color: Colors.textSecondary, lineHeight: 20 },
  quickReplies: { flexDirection: 'row', gap: Spacing.xs, marginBottom: Spacing.sm, flexWrap: 'wrap' },
  quickChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: BorderRadius.full, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.bgInput },
  quickChipText: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textMuted },
  miaInputRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, backgroundColor: Colors.bgDark, borderRadius: BorderRadius.full, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: 14, paddingVertical: 6 },
  miaInput: { flex: 1, fontFamily: Typography.sans, fontSize: Typography.sizes.sm, color: Colors.textSecondary, paddingVertical: 4 },
  sendBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: Colors.bgInput, alignItems: 'center', justifyContent: 'center' },
  sendBtnActive: { backgroundColor: Colors.teal },
  featuresGrid: { gap: Spacing.sm },
  featuresRow: { flexDirection: 'row', gap: Spacing.sm },
  featCard: { borderRadius: BorderRadius.lg, borderWidth: 1, padding: 14, overflow: 'hidden' },
  featIconWrap: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.sm },
  featTitle: { fontFamily: Typography.sansMedium, fontSize: Typography.sizes.sm, marginBottom: 2 },
  featSub: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs },
  featCorner: { position: 'absolute', width: 60, height: 60, borderRadius: 30, right: -16, bottom: -16, opacity: 0.12 },
  chartCard: { backgroundColor: Colors.bgCard, borderRadius: BorderRadius.lg, borderWidth: 1, borderColor: Colors.border, padding: Spacing.md },
  chartHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.md },
  chartTitle: { fontFamily: Typography.sansMedium, fontSize: Typography.sizes.sm, color: Colors.textSecondary },
  chartPeriod: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textMuted },
  chartBars: { flexDirection: 'row', alignItems: 'flex-end', height: BAR_MAX_H + 20, gap: 6, marginBottom: Spacing.sm },
  barCol: { flex: 1, alignItems: 'center', gap: 4, justifyContent: 'flex-end' },
  bar: { width: '100%', borderRadius: 3 },
  barToday: { backgroundColor: Colors.teal, borderWidth: 1, borderColor: Colors.tealLight },
  barDay: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textFaint },
  barDayToday: { color: Colors.tealLight },
  chartLegend: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: Spacing.sm, borderTopWidth: 1, borderTopColor: Colors.borderLight },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
  legendText: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textFaint },
});

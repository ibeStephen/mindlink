// ─────────────────────────────────────────────────────────────
// src/screens/MoodTrackerScreen.tsx — log how you feel, see the trend (live data)
// ─────────────────────────────────────────────────────────────
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, TextInput, Animated,
  KeyboardAvoidingView, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { Colors, Typography, Spacing, BorderRadius } from '../theme';
import { moodAPI, errorMessage, MoodLog } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { localDateISO, time12h, toWeekPoints, emptyWeek, WeekPoint } from '../utils/date';

const BAR_MAX_H = 56;

type Level = 1 | 2 | 3 | 4 | 5;
const MOOD_LEVELS: { level: Level; emoji: string; label: string; color: string }[] = [
  { level: 1, emoji: '😞', label: 'Terrible', color: Colors.error },
  { level: 2, emoji: '😔', label: 'Low',      color: Colors.warning },
  { level: 3, emoji: '😐', label: 'Neutral',  color: '#5F8BAD' },
  { level: 4, emoji: '🙂', label: 'Good',     color: Colors.teal },
  { level: 5, emoji: '😊', label: 'Great',    color: '#639922' },
];
const moodFor = (level: number) => MOOD_LEVELS.find(m => m.level === level) ?? MOOD_LEVELS[2];

function MoodChart({ week }: { week: WeekPoint[] }) {
  const anims = useRef(week.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    Animated.stagger(60, anims.map((a, i) =>
      Animated.timing(a, { toValue: week[i]?.score ?? 0, duration: 500, useNativeDriver: false })
    )).start();
  }, [week, anims]);

  return (
    <View style={cs.card}>
      <Text style={cs.title}>Last 7 days</Text>
      <View style={cs.bars}>
        {week.map((item, i) => (
          <View key={item.date} style={cs.col}>
            <Animated.View style={[
              cs.bar,
              { height: anims[i].interpolate({ inputRange: [0, 100], outputRange: [3, BAR_MAX_H], extrapolate: 'clamp' }) },
              item.isToday ? cs.barToday : { backgroundColor: 'rgba(29,158,117,0.38)' },
            ]} />
            <Text style={[cs.day, item.isToday && { color: Colors.tealLight }]}>{item.day}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
const cs = StyleSheet.create({
  card: { backgroundColor: Colors.bgCard, borderRadius: BorderRadius.lg, borderWidth: 1, borderColor: Colors.border, padding: Spacing.md, marginBottom: Spacing.md },
  title: { fontFamily: Typography.sansMedium, fontSize: Typography.sizes.sm, color: Colors.textSecondary, marginBottom: Spacing.md },
  bars: { flexDirection: 'row', alignItems: 'flex-end', height: BAR_MAX_H + 18, gap: 5 },
  col: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  bar: { width: '100%', borderRadius: 3 },
  barToday: { backgroundColor: Colors.teal, borderWidth: 1, borderColor: Colors.tealLight },
  day: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textFaint },
});

function LogRow({ log, onDelete }: { log: MoodLog; onDelete: () => void }) {
  const mood = moodFor(log.level);
  return (
    <View style={ls.row}>
      <View style={[ls.emojiBox, { backgroundColor: mood.color + '20' }]}><Text style={ls.emoji}>{mood.emoji}</Text></View>
      <View style={ls.info}>
        <View style={ls.top}>
          <Text style={[ls.label, { color: mood.color }]}>{mood.label}</Text>
          <Text style={ls.time}>{log.date} · {log.time}</Text>
        </View>
        {log.note ? <Text style={ls.note} numberOfLines={2}>{log.note}</Text> : null}
      </View>
      <TouchableOpacity onPress={onDelete} style={ls.del} activeOpacity={0.7}>
        <Ionicons name="close" size={14} color={Colors.textFaint} />
      </TouchableOpacity>
    </View>
  );
}
const ls = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm, backgroundColor: Colors.bgCard, borderRadius: BorderRadius.md, borderWidth: 1, borderColor: Colors.border, padding: Spacing.sm + 2, marginBottom: Spacing.xs },
  emojiBox: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 18 },
  info: { flex: 1 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
  label: { fontFamily: Typography.sansMedium, fontSize: Typography.sizes.sm },
  time: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textFaint },
  note: { fontFamily: Typography.sans, fontSize: Typography.sizes.sm, color: Colors.textSecondary, lineHeight: 18 },
  del: { padding: 4 },
});

export default function MoodTrackerScreen() {
  const navigation = useNavigation();
  const { refreshUser } = useAuth();

  const [level, setLevel]       = useState<Level>(4);
  const [note, setNote]         = useState('');
  const [logs, setLogs]         = useState<MoodLog[]>([]);
  const [week, setWeek]         = useState<WeekPoint[]>(emptyWeek);
  const [saving, setSaving]     = useState(false);
  const [error, setError]       = useState('');
  const scale = useRef(new Animated.Value(1)).current;
  const mood  = useMemo(() => moodFor(level), [level]);
  const today = localDateISO();
  const loggedToday = logs.some(l => l.date === today);

  const loadStats = useCallback(() => {
    moodAPI.getStats().then(s => setWeek(toWeekPoints(s.weekData))).catch(() => undefined);
  }, []);

  useEffect(() => {
    moodAPI.getHistory(1, 30).then(setLogs).catch(err => setError(errorMessage(err)));
    loadStats();
  }, [loadStats]);

  const pick = (l: Level) => {
    setLevel(l);
    scale.setValue(0.7);
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, tension: 200, friction: 8 }).start();
  };

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      const created = await moodAPI.log(level, note.trim(), today, time12h());
      setLogs(prev => [created, ...prev]);
      setNote('');
      loadStats();
      refreshUser();                       // the streak may have gone up
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = (log: MoodLog) =>
    Alert.alert('Delete this entry?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try { await moodAPI.delete(log._id); setLogs(prev => prev.filter(l => l._id !== log._id)); loadStats(); }
          catch (err) { Alert.alert('Could not delete', errorMessage(err)); }
        },
      },
    ]);

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">

          <LinearGradient colors={[Colors.bgCard, Colors.bgDark]} style={styles.header}>
            <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()} activeOpacity={0.7}>
              <Ionicons name="arrow-back" size={20} color={Colors.textMuted} />
            </TouchableOpacity>
            <View>
              <Text style={styles.headerTitle}>Mood tracker</Text>
              <Text style={styles.headerSub}>How are you feeling right now?</Text>
            </View>
          </LinearGradient>

          <View style={styles.body}>
            <View style={styles.hero}>
              <Animated.Text style={[styles.bigEmoji, { transform: [{ scale }] }]}>{mood.emoji}</Animated.Text>
              <Text style={[styles.bigLabel, { color: mood.color }]}>{mood.label}</Text>
            </View>

            <View style={styles.levels}>
              {MOOD_LEVELS.map(m => (
                <TouchableOpacity
                  key={m.level}
                  style={[styles.levelBtn, level === m.level && { backgroundColor: m.color + '28', borderColor: m.color }]}
                  onPress={() => pick(m.level)}
                  activeOpacity={0.75}
                >
                  <Text style={styles.levelEmoji}>{m.emoji}</Text>
                  <Text style={[styles.levelLabel, level === m.level && { color: m.color, fontFamily: Typography.sansMedium }]}>{m.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.noteCard}>
              <Text style={styles.noteLabel}>Add a note (optional)</Text>
              <TextInput
                style={styles.noteInput}
                placeholder="What's on your mind?"
                placeholderTextColor={Colors.textFaint}
                value={note}
                onChangeText={setNote}
                multiline
                maxLength={300}
                selectionColor={Colors.teal}
              />
            </View>

            {error ? <Text style={styles.error}>{error}</Text> : null}
            {loggedToday && (
              <View style={styles.banner}>
                <Ionicons name="checkmark-circle" size={14} color={Colors.teal} />
                <Text style={styles.bannerText}>You've checked in today — add another any time.</Text>
              </View>
            )}

            <TouchableOpacity style={[styles.logBtn, saving && { opacity: 0.5 }]} onPress={save} disabled={saving} activeOpacity={0.85}>
              <Ionicons name="add-circle-outline" size={18} color={Colors.bgDark} />
              <Text style={styles.logBtnText}>{saving ? 'Saving…' : 'Log this mood'}</Text>
            </TouchableOpacity>

            <Text style={styles.sectionLabel}>Trend</Text>
            <MoodChart week={week} />

            {logs.length > 0 && (
              <>
                <Text style={styles.sectionLabel}>Recent logs</Text>
                {logs.slice(0, 10).map(l => <LogRow key={l._id} log={l} onDelete={() => remove(l)} />)}
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bgDark },
  content: { paddingBottom: Spacing.xl },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.screenPadding, paddingTop: Spacing.sm, paddingBottom: Spacing.lg },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.bgInput, borderWidth: 1, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: Typography.serif, fontSize: Typography.sizes.xxl, color: Colors.textPrimary },
  headerSub: { fontFamily: Typography.sans, fontSize: Typography.sizes.sm, color: Colors.textMuted, marginTop: 2 },
  body: { paddingHorizontal: Spacing.screenPadding },
  hero: { alignItems: 'center', paddingVertical: Spacing.lg },
  bigEmoji: { fontSize: 72 },
  bigLabel: { fontFamily: Typography.serif, fontSize: Typography.sizes.xl, marginTop: Spacing.xs },
  levels: { flexDirection: 'row', gap: Spacing.xs, marginBottom: Spacing.md },
  levelBtn: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: BorderRadius.md, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.bgCard, gap: 3 },
  levelEmoji: { fontSize: 22 },
  levelLabel: { fontFamily: Typography.sans, fontSize: 9, color: Colors.textMuted },
  noteCard: { backgroundColor: Colors.bgCard, borderRadius: BorderRadius.lg, borderWidth: 1, borderColor: Colors.border, padding: Spacing.md, marginBottom: Spacing.md },
  noteLabel: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textMuted, marginBottom: Spacing.sm, textTransform: 'uppercase', letterSpacing: 0.7 },
  noteInput: { fontFamily: Typography.sans, fontSize: Typography.sizes.md, color: Colors.textPrimary, lineHeight: 22, minHeight: 70, textAlignVertical: 'top' },
  error: { fontFamily: Typography.sans, fontSize: Typography.sizes.sm, color: Colors.error, marginBottom: Spacing.sm, lineHeight: 18 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, backgroundColor: 'rgba(29,158,117,0.10)', borderRadius: BorderRadius.sm, borderWidth: 1, borderColor: 'rgba(29,158,117,0.28)', padding: Spacing.sm, marginBottom: Spacing.sm },
  bannerText: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.tealLight, flex: 1 },
  logBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs, backgroundColor: Colors.teal, borderRadius: BorderRadius.md, paddingVertical: 14, marginBottom: Spacing.lg },
  logBtnText: { fontFamily: Typography.sansMedium, fontSize: Typography.sizes.md, color: Colors.bgDark },
  sectionLabel: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: Spacing.sm },
});

// ─────────────────────────────────────────────────────────────
// src/screens/ChatScreen.tsx — talk to Mia (real conversation via the backend)
// ─────────────────────────────────────────────────────────────
import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, FlatList, TextInput,
  KeyboardAvoidingView, Animated, Easing, Alert, Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { MainTabParamList } from '../navigation/AppNavigator';
import { Colors, Typography, Spacing, BorderRadius } from '../theme';
import { useAuth } from '../hooks/useAuth';
import { chatAPI, errorMessage } from '../services/api';
import { time12h } from '../utils/date';

type Props = BottomTabScreenProps<MainTabParamList, 'Chat'>;

type Item =
  | { id: string; kind: 'text'; sender: 'mia' | 'user'; text: string; time: string; failed?: boolean }
  | { id: string; kind: 'breathing'; time: string }
  | { id: string; kind: 'crisis'; time: string };

const HELPLINE_TEL = 'tel:+254722178177';
const QUICK_REPLIES = ['I feel better now', 'Still anxious', 'Write in journal', 'Breathing exercise'];

const uid = (p: string) => `${p}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
const textItem = (sender: 'mia' | 'user', text: string, failed = false): Item =>
  ({ id: uid(sender), kind: 'text', sender, text, time: time12h(), failed });

// ─────────────────────────────────────────────────────────────
// 4-7-8 breathing card (timer-driven, cleans up after itself)
// ─────────────────────────────────────────────────────────────
const PHASES = [
  { label: 'Breathe in…',  secs: 4, scale: 1.4 },
  { label: 'Hold…',        secs: 7, scale: 1.4 },
  { label: 'Breathe out…', secs: 8, scale: 1 },
];
const ROUNDS = 4;
const CYCLE  = PHASES.reduce((n, p) => n + p.secs, 0);   // 19 seconds

function BreathingCard() {
  const [running, setRunning] = useState(false);
  const [done, setDone]       = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const scale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setElapsed(e => e + 1), 1000);
    return () => clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (running && elapsed >= CYCLE * ROUNDS) { setRunning(false); setDone(true); }
  }, [running, elapsed]);

  const inCycle = elapsed % CYCLE;
  const round   = Math.min(ROUNDS, Math.floor(elapsed / CYCLE) + 1);
  let phaseIndex = 0;
  let phaseStart = 0;
  for (let i = 0; i < PHASES.length; i++) {
    if (inCycle < phaseStart + PHASES[i].secs) { phaseIndex = i; break; }
    phaseStart += PHASES[i].secs;
  }
  const phase    = PHASES[phaseIndex];
  const secsLeft = phase.secs - (inCycle - phaseStart);

  useEffect(() => {
    if (!running) return;
    Animated.timing(scale, {
      toValue: phase.scale, duration: phase.secs * 1000,
      easing: Easing.inOut(Easing.ease), useNativeDriver: true,
    }).start();
  }, [running, round, phaseIndex, phase.scale, phase.secs, scale]);

  const start = () => { scale.setValue(1); setElapsed(0); setDone(false); setRunning(true); };

  if (done) {
    return (
      <View style={bs.card}>
        <View style={bs.doneRow}>
          <Ionicons name="checkmark-circle" size={28} color={Colors.teal} />
          <View>
            <Text style={bs.doneTitle}>Exercise complete</Text>
            <Text style={bs.doneSub}>{ROUNDS} rounds · well done 🌿</Text>
          </View>
        </View>
        <TouchableOpacity style={[bs.startBtn, { marginTop: Spacing.sm }]} onPress={start} activeOpacity={0.85}>
          <Text style={bs.startBtnText}>Go again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (!running) {
    return (
      <View style={bs.card}>
        <Text style={bs.cardTitle}>4-7-8 Breathing · {ROUNDS} rounds</Text>
        <View style={bs.phasesRow}>
          {[{ label: 'Inhale', s: 4 }, { label: 'Hold', s: 7 }, { label: 'Exhale', s: 8 }].map(p => (
            <View key={p.label} style={bs.phaseBox}>
              <Text style={bs.phaseSec}>{p.s}</Text>
              <Text style={bs.phaseLabel}>{p.label}</Text>
            </View>
          ))}
        </View>
        <TouchableOpacity style={bs.startBtn} onPress={start} activeOpacity={0.85}>
          <Text style={bs.startBtnText}>Start exercise</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={bs.card}>
      <Text style={bs.cardTitle}>Round {round} of {ROUNDS}</Text>
      <View style={bs.circleWrap}>
        <Animated.View style={[bs.circle, { transform: [{ scale }] }]}>
          <Text style={bs.circleSec}>{secsLeft}</Text>
        </Animated.View>
      </View>
      <Text style={bs.phaseText}>{phase.label}</Text>
    </View>
  );
}

const bs = StyleSheet.create({
  card: { backgroundColor: Colors.bgCard, borderRadius: BorderRadius.lg, borderWidth: 1, borderColor: Colors.border, padding: Spacing.md, marginLeft: Spacing.screenPadding + 31, marginRight: Spacing.screenPadding, marginTop: 4, marginBottom: Spacing.xs },
  cardTitle: { fontFamily: Typography.sansMedium, fontSize: Typography.sizes.sm, color: Colors.textSecondary, marginBottom: Spacing.sm },
  phasesRow: { flexDirection: 'row', gap: Spacing.xs, marginBottom: Spacing.sm },
  phaseBox: { flex: 1, backgroundColor: Colors.tealFaint, borderRadius: BorderRadius.sm, padding: Spacing.sm, alignItems: 'center' },
  phaseSec: { fontFamily: Typography.serif, fontSize: 20, color: Colors.teal },
  phaseLabel: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textMuted, marginTop: 2 },
  startBtn: { backgroundColor: Colors.teal, borderRadius: BorderRadius.sm, paddingVertical: 10, alignItems: 'center' },
  startBtnText: { fontFamily: Typography.sansMedium, fontSize: Typography.sizes.sm, color: Colors.bgDark },
  circleWrap: { alignItems: 'center', justifyContent: 'center', height: 110, marginBottom: Spacing.sm },
  circle: { width: 80, height: 80, borderRadius: 40, backgroundColor: Colors.tealFaint, borderWidth: 2, borderColor: Colors.teal, alignItems: 'center', justifyContent: 'center' },
  circleSec: { fontFamily: Typography.serif, fontSize: 28, color: Colors.teal },
  phaseText: { fontFamily: Typography.sans, fontSize: Typography.sizes.sm, color: Colors.textMuted, textAlign: 'center' },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  doneTitle: { fontFamily: Typography.sansMedium, fontSize: Typography.sizes.md, color: Colors.textPrimary },
  doneSub: { fontFamily: Typography.sans, fontSize: Typography.sizes.sm, color: Colors.textMuted, marginTop: 2 },
});

// ─────────────────────────────────────────────────────────────
// Crisis card — shown whenever the backend flags a crisis message
// ─────────────────────────────────────────────────────────────
function CrisisCard() {
  return (
    <View style={cs.card}>
      <View style={cs.row}>
        <Ionicons name="heart" size={18} color={Colors.error} />
        <Text style={cs.title}>You're not alone</Text>
      </View>
      <Text style={cs.body}>
        If you might hurt yourself or you're in danger, please talk to a person right now.
        In Kenya you can call <Text style={cs.bold}>Befrienders Kenya: +254 722 178 177</Text>, or
        emergency services on 999 / 112.
      </Text>
      <TouchableOpacity style={cs.btn} onPress={() => Linking.openURL(HELPLINE_TEL)} activeOpacity={0.85}>
        <Ionicons name="call" size={16} color={Colors.bgDark} />
        <Text style={cs.btnText}>Call Befrienders Kenya</Text>
      </TouchableOpacity>
    </View>
  );
}

const cs = StyleSheet.create({
  card: { marginHorizontal: Spacing.screenPadding, marginVertical: Spacing.xs, backgroundColor: 'rgba(226,75,74,0.10)', borderRadius: BorderRadius.lg, borderWidth: 1, borderColor: 'rgba(226,75,74,0.35)', padding: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, marginBottom: Spacing.xs },
  title: { fontFamily: Typography.sansMedium, fontSize: Typography.sizes.md, color: Colors.textPrimary },
  body: { fontFamily: Typography.sans, fontSize: Typography.sizes.sm, color: Colors.textSecondary, lineHeight: 20, marginBottom: Spacing.sm },
  bold: { fontFamily: Typography.sansMedium, color: Colors.textPrimary },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs, backgroundColor: Colors.teal, borderRadius: BorderRadius.md, paddingVertical: 12 },
  btnText: { fontFamily: Typography.sansMedium, fontSize: Typography.sizes.sm, color: Colors.bgDark },
});

// ─────────────────────────────────────────────────────────────
// Typing indicator
// ─────────────────────────────────────────────────────────────
function TypingIndicator() {
  const dots = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;

  useEffect(() => {
    const loops = dots.map((dot, i) => Animated.loop(Animated.sequence([
      Animated.delay(i * 150),
      Animated.timing(dot, { toValue: -5, duration: 300, useNativeDriver: true }),
      Animated.timing(dot, { toValue: 0,  duration: 300, useNativeDriver: true }),
      Animated.delay(600),
    ])));
    loops.forEach(l => l.start());
    return () => loops.forEach(l => l.stop());
  }, [dots]);

  return (
    <View style={ts.row}>
      <View style={ts.avatar}><Text style={ts.avatarLetter}>M</Text></View>
      <View style={ts.bubble}>
        {dots.map((d, i) => <Animated.View key={i} style={[ts.dot, { transform: [{ translateY: d }] }]} />)}
      </View>
      <Text style={ts.label}>Mia is typing…</Text>
    </View>
  );
}

const ts = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: Spacing.screenPadding, paddingBottom: Spacing.sm },
  avatar: { width: 24, height: 24, borderRadius: 12, backgroundColor: Colors.teal, alignItems: 'center', justifyContent: 'center' },
  avatarLetter: { fontFamily: Typography.serif, fontSize: 11, color: Colors.bgDark },
  bubble: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: Colors.bgCard, borderWidth: 1, borderColor: Colors.border, borderRadius: BorderRadius.md, borderBottomLeftRadius: 4, paddingHorizontal: 12, paddingVertical: 10 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: Colors.tealLight },
  label: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textFaint },
});

// ─────────────────────────────────────────────────────────────
// One row of the conversation
// ─────────────────────────────────────────────────────────────
function Row({ item }: { item: Item }) {
  if (item.kind === 'breathing') return <BreathingCard />;
  if (item.kind === 'crisis')    return <CrisisCard />;

  const mia = item.sender === 'mia';
  return (
    <View style={[ms.row, mia ? ms.rowMia : ms.rowUser]}>
      {mia && <View style={ms.avatar}><Text style={ms.avatarLetter}>M</Text></View>}
      <View style={[ms.bubble, mia ? ms.bubbleMia : ms.bubbleUser, item.failed && ms.bubbleFailed]}>
        <Text style={[ms.text, mia ? ms.textMia : ms.textUser, item.failed && ms.textFailed]}>{item.text}</Text>
        <Text style={[ms.time, mia ? ms.timeMia : ms.timeUser]}>{item.time}</Text>
      </View>
    </View>
  );
}

const ms = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 7, marginBottom: Spacing.xs, paddingHorizontal: Spacing.screenPadding },
  rowMia: { justifyContent: 'flex-start' },
  rowUser: { justifyContent: 'flex-end' },
  avatar: { width: 24, height: 24, borderRadius: 12, backgroundColor: Colors.teal, alignItems: 'center', justifyContent: 'center' },
  avatarLetter: { fontFamily: Typography.serif, fontSize: 11, color: Colors.bgDark },
  bubble: { maxWidth: '78%', borderRadius: BorderRadius.md, padding: Spacing.sm + 2 },
  bubbleMia: { backgroundColor: Colors.bgCard, borderWidth: 1, borderColor: Colors.border, borderBottomLeftRadius: 4 },
  bubbleUser: { backgroundColor: Colors.teal, borderBottomRightRadius: 4 },
  bubbleFailed: { borderColor: 'rgba(226,75,74,0.5)', backgroundColor: 'rgba(226,75,74,0.08)' },
  text: { fontSize: Typography.sizes.sm, lineHeight: 20 },
  textMia: { fontFamily: Typography.sans, color: Colors.textSecondary },
  textUser: { fontFamily: Typography.sans, color: Colors.bgDark },
  textFailed: { color: Colors.error },
  time: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, marginTop: 4 },
  timeMia: { color: Colors.textFaint },
  timeUser: { color: Colors.tealDark, textAlign: 'right' },
});

// ─────────────────────────────────────────────────────────────
// Screen
// ─────────────────────────────────────────────────────────────
export default function ChatScreen({ navigation, route }: Props) {
  const { user } = useAuth();
  const firstName = user?.name?.split(' ')[0] ?? 'there';

  const [items, setItems]     = useState<Item[]>([]);
  const [input, setInput]     = useState('');
  const [typing, setTyping]   = useState(false);
  const [loaded, setLoaded]   = useState(false);
  const listRef    = useRef<FlatList<Item>>(null);
  const sendingRef = useRef(false);

  // Load the saved conversation
  useEffect(() => {
    let alive = true;
    const greeting = (): Item => textItem('mia',
      `Hi ${firstName}, I'm Mia. I'm here to listen — about your day, your sleep, or anything weighing on you. How are you feeling right now?`);

    chatAPI.getHistory(1, 40)
      .then(msgs => {
        if (!alive) return;
        const mapped: Item[] = msgs.map(m => ({
          id: m._id, kind: 'text', sender: m.sender, text: m.text, time: time12h(new Date(m.createdAt)),
        }));
        setItems(mapped.length ? mapped : [greeting()]);
      })
      .catch(() => { if (alive) setItems([greeting()]); })
      .finally(() => { if (alive) setLoaded(true); });

    return () => { alive = false; };
  }, [firstName]);

  const send = useCallback(async (raw: string) => {
    const text = raw.trim();
    if (!text || sendingRef.current) return;
    sendingRef.current = true;
    setInput('');
    setItems(prev => [...prev, textItem('user', text)]);
    setTyping(true);
    try {
      const res = await chatAPI.sendMessage(text);
      const extra: Item[] = res.isCrisis ? [{ id: uid('crisis'), kind: 'crisis', time: time12h() }] : [];
      setItems(prev => [
        ...prev,
        { id: res.miaMessage._id, kind: 'text', sender: 'mia', text: res.miaMessage.text, time: time12h() },
        ...extra,
      ]);
    } catch (err) {
      setItems(prev => [...prev, textItem('mia', errorMessage(err), true)]);
    } finally {
      setTyping(false);
      sendingRef.current = false;
    }
  }, []);

  // A message typed on the Home screen arrives here as a route param
  const sendRef = useRef(send);
  sendRef.current = send;
  const initial = route.params?.initialMessage;
  useEffect(() => {
    if (initial && loaded) {
      navigation.setParams({ initialMessage: undefined });
      void sendRef.current(initial);
    }
  }, [initial, loaded, navigation]);

  const onQuickReply = (label: string) => {
    if (label === 'Write in journal')   { navigation.navigate('Journal'); return; }
    if (label === 'Breathing exercise') {
      setItems(prev => [...prev, { id: uid('breath'), kind: 'breathing', time: time12h() }]);
      return;
    }
    void send(label);
  };

  const openMenu = () =>
    Alert.alert('Conversation', undefined, [
      {
        text: 'Clear conversation', style: 'destructive',
        onPress: async () => {
          try {
            await chatAPI.clearHistory();
            setItems([textItem('mia', `Fresh start, ${firstName}. What's on your mind?`)]);
          } catch (err) { Alert.alert('Could not clear', errorMessage(err)); }
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);

  const canSend = input.trim().length > 0 && !typing;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView style={styles.kav} behavior="padding">

        <LinearGradient colors={['#0F2219', Colors.bgDark]} style={styles.header}>
          <View style={styles.headerRow}>
            <TouchableOpacity style={styles.headerBtn} onPress={() => navigation.navigate('Home')} activeOpacity={0.7}>
              <Ionicons name="arrow-back" size={20} color={Colors.textMuted} />
            </TouchableOpacity>
            <View style={styles.headerMia}>
              <View style={styles.headerAvatar}>
                <Text style={styles.headerAvatarLetter}>M</Text>
                <View style={styles.onlinePip} />
              </View>
              <View>
                <Text style={styles.headerName}>Mia</Text>
                <Text style={styles.headerStatus}>AI wellness guide · private</Text>
              </View>
            </View>
            <TouchableOpacity style={styles.headerBtn} onPress={openMenu} activeOpacity={0.7}>
              <Ionicons name="ellipsis-vertical" size={18} color={Colors.textMuted} />
            </TouchableOpacity>
          </View>
          <View style={styles.banner}>
            <Ionicons name="star" size={12} color={Colors.teal} />
            <Text style={styles.bannerText}>
              <Text style={styles.bannerAccent}>{user?.streak?.current ?? 0}-day</Text> streak · Mia is an AI, not a replacement for professional care
            </Text>
          </View>
        </LinearGradient>

        <FlatList
          ref={listRef}
          data={items}
          keyExtractor={i => i.id}
          renderItem={({ item }) => <Row item={item} />}
          style={styles.list}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          ListFooterComponent={typing ? <TypingIndicator /> : null}
        />

        <View style={styles.inputArea}>
          <View style={styles.quickReplies}>
            {QUICK_REPLIES.map(r => (
              <TouchableOpacity key={r} style={styles.quickChip} onPress={() => onQuickReply(r)} activeOpacity={0.7}>
                <Text style={styles.quickChipText}>{r}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              placeholder="Message Mia..."
              placeholderTextColor={Colors.textFaint}
              value={input}
              onChangeText={setInput}
              selectionColor={Colors.teal}
              multiline
              maxLength={1000}
            />
            <TouchableOpacity
              style={[styles.sendBtn, canSend && styles.sendBtnActive]}
              onPress={() => send(input)}
              disabled={!canSend}
              accessibilityRole="button"
              accessibilityLabel="Send message"
              activeOpacity={0.85}
            >
              <Ionicons name="arrow-up" size={18} color={canSend ? Colors.bgDark : Colors.textFaint} />
            </TouchableOpacity>
          </View>
        </View>

      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bgDark },
  kav: { flex: 1 },
  header: { paddingBottom: Spacing.xs },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.md, paddingTop: Spacing.sm, paddingBottom: Spacing.sm },
  headerBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: Colors.tealFaint, alignItems: 'center', justifyContent: 'center' },
  headerMia: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flex: 1, paddingHorizontal: Spacing.sm },
  headerAvatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: Colors.teal, alignItems: 'center', justifyContent: 'center' },
  headerAvatarLetter: { fontFamily: Typography.serif, fontSize: 17, color: Colors.bgDark },
  onlinePip: { position: 'absolute', bottom: 1, right: 1, width: 9, height: 9, borderRadius: 5, backgroundColor: Colors.teal, borderWidth: 1.5, borderColor: Colors.bgDark },
  headerName: { fontFamily: Typography.serif, fontSize: Typography.sizes.lg, color: Colors.textPrimary },
  headerStatus: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textMuted, marginTop: 1 },
  banner: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, backgroundColor: Colors.bgCard, borderTopWidth: 1, borderBottomWidth: 1, borderColor: Colors.border, paddingHorizontal: Spacing.screenPadding, paddingVertical: 7 },
  bannerText: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textSecondary, flex: 1 },
  bannerAccent: { fontFamily: Typography.sansMedium, color: Colors.tealLight },
  list: { flex: 1 },
  listContent: { paddingTop: Spacing.sm, paddingBottom: Spacing.md },
  inputArea: { backgroundColor: Colors.bgCard, borderTopWidth: 1, borderTopColor: Colors.border, paddingHorizontal: Spacing.screenPadding, paddingTop: Spacing.sm, paddingBottom: Spacing.sm },
  quickReplies: { flexDirection: 'row', gap: Spacing.xs, marginBottom: Spacing.sm, flexWrap: 'wrap' },
  quickChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: BorderRadius.full, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.bgInput },
  quickChipText: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textMuted },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.sm },
  input: { flex: 1, backgroundColor: Colors.bgDark, borderWidth: 1, borderColor: Colors.border, borderRadius: BorderRadius.xl, paddingHorizontal: Spacing.md, paddingTop: 10, paddingBottom: 10, fontFamily: Typography.sans, fontSize: Typography.sizes.sm, color: Colors.textSecondary, maxHeight: 110 },
  sendBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.bgInput, alignItems: 'center', justifyContent: 'center' },
  sendBtnActive: { backgroundColor: Colors.teal },
});

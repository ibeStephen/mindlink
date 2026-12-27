// ─────────────────────────────────────────────────────────────
// src/screens/JournalScreen.tsx — API-connected version
// ─────────────────────────────────────────────────────────────

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, TextInput, KeyboardAvoidingView, Platform,
  Animated, Alert, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons }       from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Typography, Spacing, BorderRadius } from '../theme';
import { journalAPI, errorMessage, JournalEntry } from '../services/api';
import { localDateISO, dateLabel, time12h } from '../utils/date';

const { width: SCREEN_W } = Dimensions.get('window');

type Tab = 'write' | 'past';

type MoodTag = { id:string; label:string; emoji:string; color:string };

const MOOD_TAGS: MoodTag[] = [
  { id:'calm',     label:'Calm',     emoji:'😌', color:Colors.teal    },
  { id:'anxious',  label:'Anxious',  emoji:'😰', color:Colors.warning  },
  { id:'happy',    label:'Happy',    emoji:'😊', color:'#639922'       },
  { id:'sad',      label:'Sad',      emoji:'😔', color:Colors.navy     },
  { id:'angry',    label:'Angry',    emoji:'😤', color:Colors.error    },
  { id:'grateful', label:'Grateful', emoji:'🙏', color:'#9B59B6'       },
  { id:'tired',    label:'Tired',    emoji:'😴', color:'#5F8BAD'       },
  { id:'hopeful',  label:'Hopeful',  emoji:'🌱', color:Colors.tealLight },
];

const PROMPTS = [
  'What is one thing that challenged you today, and how did you respond?',
  'Describe a moment today when you felt most like yourself.',
  'What are three things you are grateful for right now?',
  'What emotion has been most present for you today, and why?',
  'What is one thing you would tell your past self about this week?',
  'What does your mind need most right now — rest, connection, or clarity?',
  'Write about something that made you smile today, however small.',
];

const countWords = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;
const getMoodById = (id: string) => MOOD_TAGS.find(m => m.id === id) ?? MOOD_TAGS[0];

function MoodPill({ mood, selected, onPress }: { mood:MoodTag; selected:boolean; onPress:()=>void }) {
  return (
    <TouchableOpacity
      style={[pillS.pill, selected && { backgroundColor:mood.color+'28', borderColor:mood.color }]}
      onPress={onPress} activeOpacity={0.75}
    >
      <Text style={pillS.emoji}>{mood.emoji}</Text>
      <Text style={[pillS.label, selected && { color:mood.color, fontFamily:Typography.sansMedium }]}>{mood.label}</Text>
    </TouchableOpacity>
  );
}
const pillS = StyleSheet.create({
  pill:  { flexDirection:'row', alignItems:'center', gap:4, paddingHorizontal:10, paddingVertical:5, borderRadius:BorderRadius.full, borderWidth:1, borderColor:Colors.border, backgroundColor:Colors.bgInput },
  emoji: { fontSize:13 },
  label: { fontFamily:Typography.sans, fontSize:Typography.sizes.xs, color:Colors.textMuted },
});

function EntryCard({ entry }: { entry:JournalEntry }) {
  const [expanded, setExpanded] = useState(false);
  const mood    = getMoodById(entry.mood);
  const preview = entry.text.slice(0, 120);
  const trunc   = entry.text.length > 120;
  return (
    <TouchableOpacity style={entryS.card} onPress={() => setExpanded(e => !e)} activeOpacity={0.85}>
      <View style={entryS.header}>
        <View><Text style={entryS.date}>{entry.dateLabel}</Text><Text style={entryS.time}>{entry.time}</Text></View>
        <View style={[entryS.moodBadge, { backgroundColor:mood.color+'20', borderColor:mood.color+'55' }]}>
          <Text style={entryS.moodEmoji}>{mood.emoji}</Text>
          <Text style={[entryS.moodLabel, { color:mood.color }]}>{mood.label}</Text>
        </View>
      </View>
      <Text style={entryS.text}>{expanded ? entry.text : trunc ? `${preview}...` : preview}</Text>
      <View style={entryS.footer}>
        <Text style={entryS.wordCount}>{entry.wordCount} words</Text>
        {(trunc || expanded) && (
          <View style={{ flexDirection:'row', alignItems:'center', gap:3 }}>
            <Text style={entryS.expandText}>{expanded ? 'Show less' : 'Read more'}</Text>
            <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={12} color={Colors.textMuted} />
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}
const entryS = StyleSheet.create({
  card: { backgroundColor:Colors.bgCard, borderRadius:BorderRadius.lg, borderWidth:1, borderColor:Colors.border, padding:Spacing.md, marginBottom:Spacing.sm },
  header: { flexDirection:'row', justifyContent:'space-between', alignItems:'flex-start', marginBottom:Spacing.sm },
  date:  { fontFamily:Typography.sansMedium, fontSize:Typography.sizes.sm, color:Colors.textPrimary },
  time:  { fontFamily:Typography.sans, fontSize:Typography.sizes.xs, color:Colors.textMuted },
  moodBadge: { flexDirection:'row', alignItems:'center', gap:4, paddingHorizontal:8, paddingVertical:3, borderRadius:BorderRadius.full, borderWidth:1 },
  moodEmoji: { fontSize:11 },
  moodLabel: { fontFamily:Typography.sans, fontSize:Typography.sizes.xs },
  text: { fontFamily:Typography.sans, fontSize:Typography.sizes.sm, color:Colors.textSecondary, lineHeight:20, marginBottom:Spacing.sm },
  footer: { flexDirection:'row', justifyContent:'space-between', alignItems:'center', paddingTop:Spacing.xs, borderTopWidth:1, borderTopColor:Colors.borderLight },
  wordCount: { fontFamily:Typography.sans, fontSize:Typography.sizes.xs, color:Colors.textFaint },
  expandText:{ fontFamily:Typography.sans, fontSize:Typography.sizes.xs, color:Colors.textMuted },
});

export default function JournalScreen() {
  const [activeTab,    setActiveTab]    = useState<Tab>('write');
  const [text,         setText]         = useState('');
  const [selectedMood, setMood]         = useState('calm');
  const [isSaving,     setIsSaving]     = useState(false);
  const [savedToday,   setSavedToday]   = useState(false);
  const [entries,      setEntries]      = useState<JournalEntry[]>([]);
  const [isLoading,    setIsLoading]    = useState(true);
  const [aiSummary,    setAiSummary]    = useState('');
  const tabAnim = useRef(new Animated.Value(0)).current;
  const todaysPrompt = useMemo(() => PROMPTS[new Date().getDay()], []);
  const wordCount    = useMemo(() => countWords(text), [text]);
  const TAB_W        = SCREEN_W / 2;

  // Load entries from API
  useEffect(() => {
    journalAPI.getAll(1)
      .then(list => {
        setEntries(list);
        setSavedToday(list.some(e => e.date === localDateISO()));
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
    
    journalAPI.getWeeklySummary()
      .then(data => { if (data?.summary) setAiSummary(data.summary); })
      .catch(() => {});
  }, []);

  const switchTab = useCallback((tab: Tab) => {
    setActiveTab(tab);
    Animated.spring(tabAnim, { toValue:tab==='write'?0:1, useNativeDriver:true, tension:80, friction:10 }).start();
  }, [tabAnim]);

  const saveEntry = useCallback(async () => {
    if (text.trim().length < 10) {
      Alert.alert('Too short', 'Write at least a few sentences before saving.', [{ text:'OK' }]);
      return;
    }
    setIsSaving(true);
    try {
      const newEntry = await journalAPI.create({
        date:      localDateISO(),
        dateLabel: dateLabel(),
        time:      time12h(),
        mood:      selectedMood,
        text:      text.trim(),
        wordCount,
        prompt:    todaysPrompt,
      });
      setEntries(prev => [newEntry, ...prev]);
      setText('');
      setSavedToday(true);
      switchTab('past');
    } catch (err) {
      Alert.alert('Save failed', errorMessage(err), [{ text:'OK' }]);
    } finally {
      setIsSaving(false);
    }
  }, [text, selectedMood, wordCount, todaysPrompt, switchTab]);

  const indicatorX = tabAnim.interpolate({ inputRange:[0,1], outputRange:[0, TAB_W] });

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <LinearGradient colors={[Colors.bgCard, Colors.bgDark]} style={styles.header}>
        <Text style={styles.headerTitle}>Journal</Text>
        <View style={styles.headerBadge}>
          <Text style={styles.headerCount}>{entries.length} {entries.length===1?'entry':'entries'}</Text>
        </View>
      </LinearGradient>

      {/* Tabs */}
      <View style={styles.tabBar}>
        <TouchableOpacity style={styles.tab} onPress={() => switchTab('write')} activeOpacity={0.8}>
          <Ionicons name="create-outline" size={15} color={activeTab==='write'?Colors.teal:Colors.textFaint} />
          <Text style={[styles.tabText, activeTab==='write' && styles.tabTextActive]}>Write</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.tab} onPress={() => switchTab('past')} activeOpacity={0.8}>
          <Ionicons name="book-outline" size={15} color={activeTab==='past'?Colors.teal:Colors.textFaint} />
          <Text style={[styles.tabText, activeTab==='past' && styles.tabTextActive]}>Past entries</Text>
          {entries.length > 0 && (
            <View style={styles.tabBadge}><Text style={styles.tabBadgeText}>{entries.length}</Text></View>
          )}
        </TouchableOpacity>
        <Animated.View style={[styles.tabIndicator, { width:TAB_W, transform:[{ translateX:indicatorX }] }]} />
      </View>

      {/* Write tab */}
      {activeTab === 'write' && (
        <KeyboardAvoidingView style={{ flex:1 }} behavior={Platform.OS==='ios'?'padding':'height'} keyboardVerticalOffset={90}>
          <ScrollView style={{ flex:1 }} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {savedToday && (
              <View style={styles.savedBanner}>
                <Ionicons name="checkmark-circle" size={14} color={Colors.teal} />
                <Text style={styles.savedBannerText}>You journalled today — write another if you'd like.</Text>
              </View>
            )}
            {/* Prompt */}
            <View style={styles.promptCard}>
              <View style={styles.promptHeader}>
                <View style={styles.promptIcon}><Ionicons name="bulb-outline" size={14} color={Colors.teal} /></View>
                <Text style={styles.promptLabel}>Today's prompt</Text>
              </View>
              <Text style={styles.promptText}>{todaysPrompt}</Text>
            </View>
            {/* Mood */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>How are you feeling?</Text>
              <View style={styles.moodGrid}>
                {MOOD_TAGS.map(mood => (
                  <MoodPill key={mood.id} mood={mood} selected={selectedMood===mood.id} onPress={() => setMood(mood.id)} />
                ))}
              </View>
            </View>
            {/* Editor */}
            <View style={styles.section}>
              <View style={styles.editorHeader}>
                <Text style={styles.sectionLabel}>Your entry</Text>
                <Text style={[styles.wordCounter, wordCount>=50 && styles.wordCounterGood]}>
                  {wordCount} words{wordCount>=50 ? ' ✓' : ''}
                </Text>
              </View>
              <View style={styles.editorCard}>
                <TextInput
                  style={styles.editor}
                  placeholder={`Start writing here...\n\nThere's no right or wrong way. Just let it out.`}
                  placeholderTextColor={Colors.textFaint}
                  value={text}
                  onChangeText={setText}
                  multiline
                  textAlignVertical="top"
                  selectionColor={Colors.teal}
                  scrollEnabled={false}
                />
              </View>
              {text.length > 0 && wordCount < 50 && (
                <View style={styles.progressHint}>
                  <View style={styles.progressBar}>
                    <View style={[styles.progressFill, { width: Math.min(wordCount/50, 1) * (SCREEN_W - Spacing.screenPadding*2 - Spacing.md*2) }]} />
                  </View>
                  <Text style={styles.progressText}>{50-wordCount} more words to a meaningful entry</Text>
                </View>
              )}
            </View>
          </ScrollView>
          {/* Save button */}
          <View style={styles.saveArea}>
            <TouchableOpacity
              style={[styles.saveBtn, (text.trim().length<10||isSaving) && styles.saveBtnDisabled]}
              onPress={saveEntry} disabled={text.trim().length<10||isSaving} activeOpacity={0.85}
            >
              {isSaving ? <Text style={styles.saveBtnText}>Saving...</Text> : (
                <><Ionicons name="save-outline" size={16} color={Colors.bgDark} /><Text style={styles.saveBtnText}>Save entry</Text></>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      )}

      {/* Past entries tab */}
      {activeTab === 'past' && (
        <ScrollView style={{ flex:1 }} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {isLoading ? (
            <View style={{ alignItems:'center', paddingTop:Spacing.xxl }}>
              <Text style={{ fontFamily:Typography.sans, fontSize:Typography.sizes.md, color:Colors.textMuted }}>Loading...</Text>
            </View>
          ) : entries.length === 0 ? (
            <View style={{ alignItems:'center', paddingTop:Spacing.xxl, gap:Spacing.sm }}>
              <Text style={{ fontSize:40 }}>📖</Text>
              <Text style={{ fontFamily:Typography.serif, fontSize:Typography.sizes.xl, color:Colors.textPrimary }}>No entries yet</Text>
              <Text style={{ fontFamily:Typography.sans, fontSize:Typography.sizes.md, color:Colors.textMuted, textAlign:'center' }}>Tap Write to get started.</Text>
            </View>
          ) : (
            <>
              {/* Mia summary */}
              {aiSummary ? (
                <View style={styles.summaryCard}>
                  <View style={styles.summaryHeader}>
                    <View style={styles.summaryAvatar}><Text style={styles.summaryAvatarLetter}>M</Text></View>
                    <View>
                      <Text style={styles.summaryTitle}>Mia's weekly summary</Text>
                      <Text style={styles.summarySub}>{entries.length} entries</Text>
                    </View>
                  </View>
                  <Text style={styles.summaryText}>{aiSummary}</Text>
                </View>
              ) : null}
              {/* Stats */}
              <View style={styles.statsStrip}>
                <View style={styles.stat}><Text style={styles.statNum}>{entries.length}</Text><Text style={styles.statLabel}>Total</Text></View>
                <View style={styles.statDivider} />
                <View style={styles.stat}>
                  <Text style={styles.statNum}>{entries.length>0 ? Math.round(entries.reduce((s,e)=>s+e.wordCount,0)/entries.length) : 0}</Text>
                  <Text style={styles.statLabel}>Avg words</Text>
                </View>
              </View>
              <Text style={styles.entriesLabel}>Your entries</Text>
              {entries.map(entry => <EntryCard key={entry._id} entry={entry} />)}
            </>
          )}
          <View style={{ height:Spacing.xl }} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex:1, backgroundColor:Colors.bgDark },
  header: { flexDirection:'row', justifyContent:'space-between', alignItems:'center', paddingHorizontal:Spacing.screenPadding, paddingTop:Spacing.sm, paddingBottom:Spacing.md },
  headerTitle: { fontFamily:Typography.serif, fontSize:Typography.sizes.xxl, color:Colors.textPrimary },
  headerBadge: { backgroundColor:Colors.bgInput, borderWidth:1, borderColor:Colors.border, borderRadius:BorderRadius.full, paddingHorizontal:10, paddingVertical:4 },
  headerCount: { fontFamily:Typography.sans, fontSize:Typography.sizes.xs, color:Colors.textMuted },
  tabBar: { flexDirection:'row', backgroundColor:Colors.bgCard, borderBottomWidth:1, borderBottomColor:Colors.borderLight, position:'relative' },
  tab: { flex:1, flexDirection:'row', alignItems:'center', justifyContent:'center', gap:5, paddingVertical:Spacing.sm+2 },
  tabText: { fontFamily:Typography.sans, fontSize:Typography.sizes.sm, color:Colors.textFaint },
  tabTextActive: { fontFamily:Typography.sansMedium, color:Colors.teal },
  tabBadge: { backgroundColor:Colors.teal, borderRadius:BorderRadius.full, paddingHorizontal:5, paddingVertical:1, minWidth:16, alignItems:'center' },
  tabBadgeText: { fontFamily:Typography.sansMedium, fontSize:8, color:Colors.bgDark },
  tabIndicator: { position:'absolute', bottom:0, left:0, height:2, backgroundColor:Colors.teal, borderRadius:1 },
  scrollContent: { paddingHorizontal:Spacing.screenPadding, paddingTop:Spacing.md, paddingBottom:Spacing.xl },
  savedBanner: { flexDirection:'row', alignItems:'center', gap:Spacing.xs, backgroundColor:'rgba(29,158,117,0.12)', borderWidth:1, borderColor:Colors.teal+'44', borderRadius:BorderRadius.sm, padding:Spacing.sm+2, marginBottom:Spacing.md },
  savedBannerText: { fontFamily:Typography.sans, fontSize:Typography.sizes.xs, color:Colors.tealLight, flex:1 },
  promptCard: { backgroundColor:Colors.bgCard, borderRadius:BorderRadius.lg, borderWidth:1, borderColor:Colors.border, padding:Spacing.md, marginBottom:Spacing.md },
  promptHeader: { flexDirection:'row', alignItems:'center', gap:Spacing.xs, marginBottom:Spacing.xs },
  promptIcon: { width:20, height:20, borderRadius:6, backgroundColor:Colors.tealFaint, alignItems:'center', justifyContent:'center' },
  promptLabel: { fontFamily:Typography.sansMedium, fontSize:Typography.sizes.xs, color:Colors.textMuted, textTransform:'uppercase', letterSpacing:0.7 },
  promptText: { fontFamily:Typography.sans, fontSize:Typography.sizes.md, color:Colors.textSecondary, lineHeight:22 },
  section: { marginBottom:Spacing.md },
  sectionLabel: { fontFamily:Typography.sans, fontSize:Typography.sizes.xs, color:Colors.textMuted, textTransform:'uppercase', letterSpacing:0.8, marginBottom:Spacing.sm },
  moodGrid: { flexDirection:'row', flexWrap:'wrap', gap:Spacing.xs },
  editorHeader: { flexDirection:'row', justifyContent:'space-between', alignItems:'center', marginBottom:Spacing.sm },
  wordCounter: { fontFamily:Typography.sans, fontSize:Typography.sizes.xs, color:Colors.textFaint },
  wordCounterGood: { color:Colors.teal, fontFamily:Typography.sansMedium },
  editorCard: { backgroundColor:Colors.bgCard, borderRadius:BorderRadius.lg, borderWidth:1, borderColor:Colors.border, padding:Spacing.md, minHeight:220 },
  editor: { fontFamily:Typography.sans, fontSize:Typography.sizes.md, color:Colors.textPrimary, lineHeight:24, minHeight:190 },
  progressHint: { marginTop:Spacing.sm, gap:4 },
  progressBar: { height:3, backgroundColor:Colors.bgInput, borderRadius:2, overflow:'hidden' },
  progressFill: { height:3, backgroundColor:Colors.teal, borderRadius:2 },
  progressText: { fontFamily:Typography.sans, fontSize:Typography.sizes.xs, color:Colors.textFaint },
  saveArea: { paddingHorizontal:Spacing.screenPadding, paddingVertical:Spacing.sm, backgroundColor:Colors.bgDark, borderTopWidth:1, borderTopColor:Colors.borderLight },
  saveBtn: { flexDirection:'row', alignItems:'center', justifyContent:'center', gap:Spacing.xs, backgroundColor:Colors.teal, borderRadius:BorderRadius.md, paddingVertical:14 },
  saveBtnDisabled: { backgroundColor:Colors.tealDark, opacity:0.5 },
  saveBtnText: { fontFamily:Typography.sansMedium, fontSize:Typography.sizes.md, color:Colors.bgDark },
  summaryCard: { backgroundColor:Colors.bgCard, borderRadius:BorderRadius.lg, borderWidth:1, borderColor:Colors.border, padding:Spacing.md, marginBottom:Spacing.md },
  summaryHeader: { flexDirection:'row', alignItems:'center', gap:Spacing.sm, marginBottom:Spacing.sm },
  summaryAvatar: { width:30, height:30, borderRadius:15, backgroundColor:Colors.teal, alignItems:'center', justifyContent:'center' },
  summaryAvatarLetter: { fontFamily:Typography.serif, fontSize:14, color:Colors.bgDark },
  summaryTitle: { fontFamily:Typography.sansMedium, fontSize:Typography.sizes.sm, color:Colors.textSecondary },
  summarySub:  { fontFamily:Typography.sans, fontSize:Typography.sizes.xs, color:Colors.textMuted, marginTop:1 },
  summaryText: { fontFamily:Typography.sans, fontSize:Typography.sizes.sm, color:Colors.textSecondary, lineHeight:20 },
  statsStrip:  { flexDirection:'row', backgroundColor:Colors.bgCard, borderWidth:1, borderColor:Colors.border, borderRadius:BorderRadius.lg, marginBottom:Spacing.md, overflow:'hidden' },
  stat:        { flex:1, alignItems:'center', paddingVertical:Spacing.sm+2 },
  statNum:     { fontFamily:Typography.serif, fontSize:Typography.sizes.xl, color:Colors.textPrimary },
  statLabel:   { fontFamily:Typography.sans, fontSize:Typography.sizes.xs, color:Colors.textMuted, marginTop:2 },
  statDivider: { width:1, backgroundColor:Colors.borderLight, marginVertical:Spacing.sm },
  entriesLabel:{ fontFamily:Typography.sans, fontSize:Typography.sizes.xs, color:Colors.textMuted, textTransform:'uppercase', letterSpacing:0.8, marginBottom:Spacing.sm },
});

// ─────────────────────────────────────────────────────────────
// src/screens/SleepScreen.tsx
//
// The full Sleep Health screen. Matches the navy mockup exactly.
//
// Sections:
//   • Score ring     — animated SVG circle showing 0–100 score
//   • Stats row      — bedtime, wake time, efficiency
//   • Stage bars     — awake / light / deep / REM breakdown
//   • 7-day chart    — sleep duration bar chart
//   • Mia insights   — 3 personalised observations
//   • Wind-down      — CBT-I 5-step bedtime routine with progress
//
// New concepts introduced here:
//   • Svg / Circle   — drawing the score ring with react-native-svg
//   • useEffect      — animating the ring on mount with Animated
//   • useMemo        — computing derived data without recalculating
//   • Animated.Value — smooth number interpolation for the ring
// ─────────────────────────────────────────────────────────────

import React, { useEffect, useRef, useState, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Animated,
  Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient }  from 'expo-linear-gradient';
import { Ionicons }        from '@expo/vector-icons';
import { Colors, Typography, Spacing, BorderRadius } from '../theme';
import ProgressRing from '../components/ProgressRing';

// ─────────────────────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────────────────────

const { width: SCREEN_W } = Dimensions.get('window');

// Sleep score — in production comes from the wearable/sleep API
const SLEEP_SCORE = 82;

// SVG ring geometry
const RING_SIZE       = 160;   // outer diameter of the ring area
const RING_RADIUS     = 60;    // radius of the circle stroke path
const RING_STROKE     = 10;    // thickness of the ring
const RING_CENTER     = RING_SIZE / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS; // ~376.99

// Max bar height for the 7-day chart
const BAR_MAX_H = 52;

// ─────────────────────────────────────────────────────────────
// DATA TYPES
// ─────────────────────────────────────────────────────────────

type SleepStage = {
  label:    string;
  pct:      number;   // percentage of night
  color:    string;
  iconName: string;
};

type WindDownStep = {
  id:       string;
  num:      number;
  title:    string;
  time:     string;
  done:     boolean;
  active:   boolean;
};

type DayBar = {
  day:     string;
  hours:   number;   // sleep duration in hours
  isToday: boolean;
};

type Insight = {
  id:       string;
  icon:     string;
  iconBg:   string;
  iconColor:string;
  title:    string;
  desc:     string;
};

// ─────────────────────────────────────────────────────────────
// STATIC DATA (will come from API in production)
// ─────────────────────────────────────────────────────────────

const SLEEP_STAGES: SleepStage[] = [
  { label: 'Awake', pct: 6,  color: Colors.error,   iconName: 'alert-circle-outline' },
  { label: 'Light', pct: 48, color: Colors.navy,     iconName: 'cloudy-outline'       },
  { label: 'Deep',  pct: 22, color: Colors.navyDark, iconName: 'moon-outline'         },
  { label: 'REM',   pct: 24, color: Colors.teal,     iconName: 'sparkles-outline'     },
];

const WEEK_DATA: DayBar[] = [
  { day: 'M', hours: 6.2, isToday: false },
  { day: 'T', hours: 7.1, isToday: false },
  { day: 'W', hours: 5.5, isToday: false },
  { day: 'T', hours: 7.4, isToday: false },
  { day: 'F', hours: 6.8, isToday: false },
  { day: 'S', hours: 7.8, isToday: false },
  { day: 'S', hours: 6.5, isToday: true  },
];

const INSIGHTS: Insight[] = [
  {
    id:        'deficit',
    icon:      'time-outline',
    iconBg:    'rgba(226,75,74,0.12)',
    iconColor: Colors.error,
    title:     '1.5 hrs below your goal',
    desc:      'Anxiety days correlate with shorter sleep. Try starting wind-down 30 min earlier tonight.',
  },
  {
    id:        'rem',
    icon:      'checkmark-circle-outline',
    iconBg:    'rgba(29,158,117,0.12)',
    iconColor: Colors.teal,
    title:     'Great REM this week',
    desc:      'Your REM at 24% is above average. This supports emotional processing and memory.',
  },
  {
    id:        'screen',
    icon:      'phone-portrait-outline',
    iconBg:    'rgba(186,117,23,0.12)',
    iconColor: Colors.warning,
    title:     'Screen time too late',
    desc:      'Phone usage detected past 10 PM on 5 nights. Blue light delays melatonin by ~90 min.',
  },
];

const WIND_DOWN_STEPS: WindDownStep[] = [
  { id: 'dim',       num: 1, title: 'Dim all screens',           time: '9:30 PM',  done: true,  active: false },
  { id: 'journal',   num: 2, title: 'Gratitude journal · 3 things', time: '9:45 PM', done: true, active: false },
  { id: 'breathing', num: 3, title: '4-7-8 breathing · 4 rounds', time: '10:00 PM', done: false, active: true  },
  { id: 'scan',      num: 4, title: 'Body scan meditation · 10 min', time: '10:15 PM', done: false, active: false },
  { id: 'sleep',     num: 5, title: 'Lights off · sleep mode',   time: '10:30 PM', done: false, active: false },
];

// ─────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────

// Returns a grade label for a given sleep score
function getScoreGrade(score: number): string {
  if (score >= 90) return 'Excellent night';
  if (score >= 75) return 'Good night';
  if (score >= 60) return 'Fair night';
  return 'Poor night';
}

// Returns the text colour for a grade
function getGradeColor(score: number): string {
  if (score >= 90) return Colors.teal;
  if (score >= 75) return Colors.tealLight;
  if (score >= 60) return Colors.warning;
  return Colors.error;
}

// ─────────────────────────────────────────────────────────────
// SCORE RING — animated SVG circle (see components/ProgressRing.tsx)
// ─────────────────────────────────────────────────────────────
function ScoreRing({ score }: { score: number }) {
  const grade      = getScoreGrade(score);
  const gradeColor = getGradeColor(score);

  return (
    <View style={ringStyles.wrap}>
      <ProgressRing progress={score} size={170} stroke={12} color={gradeColor} trackColor="rgba(24,95,165,0.22)">
        <Text style={[ringStyles.scoreNum, { color: gradeColor }]}>{score}</Text>
        <Text style={ringStyles.scoreMax}>/100</Text>
      </ProgressRing>

      <View style={[ringStyles.gradeBadge, { borderColor: gradeColor + '44' }]}>
        <Text style={[ringStyles.gradeText, { color: gradeColor }]}>{grade}</Text>
      </View>
      <Text style={ringStyles.dateText}>Sample data · sleep tracking from a wearable is coming soon</Text>
    </View>
  );
}

const ringStyles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingVertical: Spacing.md },
  scoreNum: { fontFamily: Typography.serif, fontSize: Typography.sizes.hero, lineHeight: 44 },
  scoreMax: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textMuted, marginTop: -2 },
  gradeBadge: { paddingHorizontal: 14, paddingVertical: 4, borderRadius: BorderRadius.full, borderWidth: 1, marginTop: Spacing.sm, marginBottom: Spacing.xs },
  gradeText: { fontFamily: Typography.sansMedium, fontSize: Typography.sizes.sm },
  dateText: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textFaint, textAlign: 'center', paddingHorizontal: Spacing.md },
});

// ─────────────────────────────────────────────────────────────
// SECTION WRAPPER — consistent card container used everywhere
// ─────────────────────────────────────────────────────────────
function SectionCard({ children }: { children: React.ReactNode }) {
  return <View style={cardStyle.card}>{children}</View>;
}

const cardStyle = StyleSheet.create({
  card: {
    backgroundColor: '#0C1E30',
    borderRadius:    BorderRadius.lg,
    borderWidth:     1,
    borderColor:     'rgba(24,95,165,0.18)',
    padding:         Spacing.md,
    marginBottom:    Spacing.sm,
  },
});

// ─────────────────────────────────────────────────────────────
// SECTION LABEL — small uppercase heading above each card
// ─────────────────────────────────────────────────────────────
function SectionLabel({ text }: { text: string }) {
  return <Text style={labelStyle.text}>{text}</Text>;
}

const labelStyle = StyleSheet.create({
  text: {
    fontFamily:    Typography.sans,
    fontSize:      Typography.sizes.xs,
    color:         '#378ADD',
    textTransform: 'uppercase',
    letterSpacing: 0.9,
    marginBottom:  Spacing.sm,
    marginTop:     Spacing.sm,
  },
});

// ─────────────────────────────────────────────────────────────
// SLEEP STAGES CARD
// Horizontal bar chart showing the % of each sleep stage.
// Each bar width = pct% of the available space.
// ─────────────────────────────────────────────────────────────
function StagesCard() {
  // Animate each bar from 0 → its real width on mount
  const barAnims = useRef(
    SLEEP_STAGES.map(() => new Animated.Value(0))
  ).current;

  useEffect(() => {
    Animated.stagger(
      100,
      barAnims.map((anim, i) =>
        Animated.timing(anim, {
          toValue:         SLEEP_STAGES[i].pct,
          duration:        600,
          useNativeDriver: false, // width is not a transform, can't use native driver
        })
      )
    ).start();
  }, [barAnims]);

  // Available bar track width (card width minus padding minus label minus pct label)
  const TRACK_W = SCREEN_W - Spacing.screenPadding * 2 - Spacing.md * 2 - 52 - 32;

  return (
    <SectionCard>
      <Text style={stageStyles.cardTitle}>Sleep stages</Text>
      <View style={stageStyles.rows}>
        {SLEEP_STAGES.map((stage, i) => {
          // Interpolate animated 0→pct into 0→TRACK_W pixels
          const barWidth = barAnims[i].interpolate({
            inputRange:  [0, 100],
            outputRange: [0, TRACK_W],
          });

          return (
            <View key={stage.label} style={stageStyles.row}>
              {/* Stage name */}
              <Text style={stageStyles.stageName}>{stage.label}</Text>

              {/* Track + animated fill */}
              <View style={[stageStyles.track, { width: TRACK_W }]}>
                <Animated.View
                  style={[
                    stageStyles.fill,
                    { width: barWidth, backgroundColor: stage.color },
                  ]}
                />
              </View>

              {/* Percentage */}
              <Text style={stageStyles.stagePct}>{stage.pct}%</Text>
            </View>
          );
        })}
      </View>

      {/* Time axis labels */}
      <View style={stageStyles.axis}>
        {['11 PM', '1 AM', '3 AM', '5 AM'].map(t => (
          <Text key={t} style={stageStyles.axisLabel}>{t}</Text>
        ))}
      </View>
    </SectionCard>
  );
}

const stageStyles = StyleSheet.create({
  cardTitle: {
    fontFamily:   Typography.sansMedium,
    fontSize:     Typography.sizes.sm,
    color:        '#85B7EB',
    marginBottom: Spacing.sm,
  },
  rows: { gap: Spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           Spacing.sm,
  },
  stageName: {
    fontFamily: Typography.sans,
    fontSize:   Typography.sizes.xs,
    color:      '#5F8BAD',
    width:      42,
  },
  track: {
    height:          10,
    backgroundColor: 'rgba(16,32,50,0.8)',
    borderRadius:    3,
    overflow:        'hidden',
  },
  fill: {
    height:       10,
    borderRadius: 3,
  },
  stagePct: {
    fontFamily: Typography.sans,
    fontSize:   Typography.sizes.xs,
    color:      '#5F8BAD',
    width:      28,
    textAlign:  'right',
  },
  axis: {
    flexDirection:  'row',
    justifyContent: 'space-between',
    marginTop:      Spacing.sm,
    paddingLeft:    50,
    paddingRight:   32,
  },
  axisLabel: {
    fontFamily: Typography.sans,
    fontSize:   8,
    color:      'rgba(24,95,165,0.45)',
  },
});

// ─────────────────────────────────────────────────────────────
// WEEKLY CHART CARD
// 7-day bar chart for sleep duration.
// Bars sized relative to the 8-hour goal line.
// ─────────────────────────────────────────────────────────────
function WeeklyChartCard() {
  const barAnims = useRef(
    WEEK_DATA.map(() => new Animated.Value(0))
  ).current;

  useEffect(() => {
    Animated.stagger(
      60,
      barAnims.map((anim, i) =>
        Animated.timing(anim, {
          toValue:         WEEK_DATA[i].hours,
          duration:        500,
          useNativeDriver: false,
        })
      )
    ).start();
  }, [barAnims]);

  // Average hours this week
  const avg = useMemo(() => {
    const total = WEEK_DATA.reduce((sum, d) => sum + d.hours, 0);
    return (total / WEEK_DATA.length).toFixed(1);
  }, []);

  return (
    <SectionCard>
      <View style={weekStyles.header}>
        <Text style={weekStyles.title}>7-day sleep duration</Text>
        <Text style={weekStyles.goal}>Goal: 8 hrs</Text>
      </View>
      <Text style={weekStyles.avg}>Avg: {avg} hrs this week</Text>

      {/* Bar chart */}
      <View style={weekStyles.barsRow}>
        {WEEK_DATA.map((item, i) => {
          // Bar height = (hours / 8) * BAR_MAX_H — capped at BAR_MAX_H
          const barH = barAnims[i].interpolate({
            inputRange:  [0, 8],
            outputRange: [0, BAR_MAX_H],
            extrapolate: 'clamp',
          });

          return (
            <View key={item.day} style={weekStyles.barCol}>
              <View style={weekStyles.barTrack}>
                <Animated.View
                  style={[
                    weekStyles.bar,
                    { height: barH },
                    item.isToday
                      ? weekStyles.barToday
                      : { backgroundColor: 'rgba(24,95,165,0.42)' },
                  ]}
                />
              </View>
              <Text style={[
                weekStyles.barDay,
                item.isToday && weekStyles.barDayToday,
              ]}>
                {item.day}
              </Text>
            </View>
          );
        })}
      </View>

      {/* Goal line label */}
      <View style={weekStyles.goalRow}>
        <View style={weekStyles.goalLine} />
        <Text style={weekStyles.goalLabel}>8hr goal</Text>
        <View style={weekStyles.goalLine} />
      </View>
    </SectionCard>
  );
}

const weekStyles = StyleSheet.create({
  header: {
    flexDirection:  'row',
    justifyContent: 'space-between',
    alignItems:     'center',
    marginBottom:   2,
  },
  title: {
    fontFamily: Typography.sansMedium,
    fontSize:   Typography.sizes.sm,
    color:      '#85B7EB',
  },
  goal: {
    fontFamily: Typography.sansMedium,
    fontSize:   Typography.sizes.xs,
    color:      '#378ADD',
  },
  avg: {
    fontFamily:   Typography.sans,
    fontSize:     Typography.sizes.xs,
    color:        '#5F8BAD',
    marginBottom: Spacing.md,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems:    'flex-end',
    gap:           6,
    height:        BAR_MAX_H + 20,
    marginBottom:  Spacing.xs,
  },
  barCol: {
    flex:           1,
    alignItems:     'center',
    justifyContent: 'flex-end',
    gap:            4,
  },
  barTrack: {
    flex:           1,
    justifyContent: 'flex-end',
    width:          '100%',
  },
  bar: {
    width:        '100%',
    borderRadius: 3,
    minHeight:    3,
  },
  barToday: {
    backgroundColor: '#378ADD',
    borderWidth:     1,
    borderColor:     '#85B7EB',
  },
  barDay: {
    fontFamily: Typography.sans,
    fontSize:   Typography.sizes.xs,
    color:      'rgba(24,95,165,0.45)',
  },
  barDayToday: {
    color: '#85B7EB',
  },
  goalRow: {
    flexDirection: 'row',
    alignItems:    'center',
    gap:           Spacing.sm,
    marginTop:     Spacing.xs,
  },
  goalLine: {
    flex:            1,
    height:          1,
    backgroundColor: 'rgba(55,138,221,0.22)',
  },
  goalLabel: {
    fontFamily: Typography.sans,
    fontSize:   8,
    color:      'rgba(55,138,221,0.45)',
  },
});

// ─────────────────────────────────────────────────────────────
// MIA INSIGHTS CARD
// Three observation rows from Mia about last night's sleep.
// ─────────────────────────────────────────────────────────────
function InsightsCard() {
  return (
    <SectionCard>
      <Text style={insightStyles.cardTitle}>Mia's insights</Text>
      {INSIGHTS.map((insight, i) => (
        <View
          key={insight.id}
          style={[
            insightStyles.row,
            i < INSIGHTS.length - 1 && insightStyles.rowBorder,
          ]}
        >
          <View style={[insightStyles.icon, { backgroundColor: insight.iconBg }]}>
            <Ionicons name={insight.icon as never} size={14} color={insight.iconColor} />
          </View>
          <View style={insightStyles.text}>
            <Text style={insightStyles.title}>{insight.title}</Text>
            <Text style={insightStyles.desc}>{insight.desc}</Text>
          </View>
        </View>
      ))}
    </SectionCard>
  );
}

const insightStyles = StyleSheet.create({
  cardTitle: {
    fontFamily:   Typography.sansMedium,
    fontSize:     Typography.sizes.sm,
    color:        '#85B7EB',
    marginBottom: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    gap:           Spacing.sm,
    paddingVertical: Spacing.sm,
    alignItems:    'flex-start',
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(24,95,165,0.15)',
  },
  icon: {
    width:          28,
    height:         28,
    borderRadius:   8,
    alignItems:     'center',
    justifyContent: 'center',
    flexShrink:     0,
    marginTop:      1,
  },
  text: { flex: 1 },
  title: {
    fontFamily: Typography.sansMedium,
    fontSize:   Typography.sizes.sm,
    color:      '#C8DCEE',
    marginBottom: 2,
  },
  desc: {
    fontFamily: Typography.sans,
    fontSize:   Typography.sizes.xs,
    color:      '#5F8BAD',
    lineHeight: 16,
  },
});

// ─────────────────────────────────────────────────────────────
// WIND-DOWN CARD
// CBT-I 5-step bedtime routine with interactive step progress.
// Done steps show a green tick, active step is highlighted,
// future steps are dimmed.
// ─────────────────────────────────────────────────────────────
function WindDownCard() {
  // Track which steps are complete — user can tap to mark done
  const [steps, setSteps] = useState<WindDownStep[]>(WIND_DOWN_STEPS);

  const markDone = (id: string) => {
    setSteps(prev => {
      const idx = prev.findIndex(s => s.id === id);
      if (idx === -1 || prev[idx].done) return prev;

      const updated = prev.map((s, i) => {
        if (i === idx)     return { ...s, done: true,  active: false };
        if (i === idx + 1) return { ...s, active: true };
        return s;
      });
      return updated;
    });
  };

  // Find the active step to show the CTA
  const activeStep = steps.find(s => s.active && !s.done);
  const allDone    = steps.every(s => s.done);

  return (
    <SectionCard>
      <Text style={wdStyles.cardTitle}>Tonight's wind-down · CBT-I</Text>

      <View style={wdStyles.steps}>
        {steps.map((step) => (
          <TouchableOpacity
            key={step.id}
            style={[
              wdStyles.step,
              step.active && wdStyles.stepActive,
              step.done   && wdStyles.stepDone,
              !step.done && !step.active && wdStyles.stepFuture,
            ]}
            onPress={() => step.active && markDone(step.id)}
            activeOpacity={step.active ? 0.8 : 1}
          >
            {/* Step number circle */}
            <View style={[
              wdStyles.numCircle,
              step.done   && wdStyles.numDone,
              step.active && wdStyles.numActive,
            ]}>
              {step.done
                ? <Ionicons name="checkmark" size={10} color={Colors.bgDark} />
                : <Text style={[
                    wdStyles.numText,
                    step.active && wdStyles.numTextActive,
                  ]}>
                    {step.num}
                  </Text>
              }
            </View>

            {/* Title */}
            <Text style={[
              wdStyles.stepTitle,
              step.done   && wdStyles.stepTitleDone,
              step.active && wdStyles.stepTitleActive,
              !step.done && !step.active && wdStyles.stepTitleFuture,
            ]}>
              {step.title}
            </Text>

            {/* Time */}
            <Text style={wdStyles.stepTime}>{step.time}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* CTA button — changes based on state */}
      {allDone ? (
        <View style={wdStyles.allDoneRow}>
          <Ionicons name="checkmark-circle" size={20} color={Colors.teal} />
          <Text style={wdStyles.allDoneText}>Wind-down complete · sleep well! 🌙</Text>
        </View>
      ) : activeStep ? (
        <TouchableOpacity
          style={wdStyles.ctaBtn}
          onPress={() => markDone(activeStep.id)}
          activeOpacity={0.85}
        >
          <Text style={wdStyles.ctaBtnText}>
            Continue — {activeStep.title}
          </Text>
        </TouchableOpacity>
      ) : null}
    </SectionCard>
  );
}

const wdStyles = StyleSheet.create({
  cardTitle: {
    fontFamily:   Typography.sansMedium,
    fontSize:     Typography.sizes.sm,
    color:        '#85B7EB',
    marginBottom: Spacing.sm,
  },
  steps: { gap: Spacing.xs, marginBottom: Spacing.sm },
  step: {
    flexDirection:   'row',
    alignItems:      'center',
    gap:             Spacing.sm,
    backgroundColor: '#07111E',
    borderRadius:    BorderRadius.sm,
    paddingVertical: 9,
    paddingHorizontal: Spacing.sm + 2,
    borderWidth:     1,
    borderColor:     'transparent',
  },
  stepActive: {
    borderColor:     'rgba(55,138,221,0.5)',
    backgroundColor: '#0C1E30',
  },
  stepDone: {
    opacity: 0.75,
  },
  stepFuture: {
    opacity: 0.4,
  },
  numCircle: {
    width:          20,
    height:         20,
    borderRadius:   10,
    backgroundColor:'rgba(24,95,165,0.22)',
    alignItems:     'center',
    justifyContent: 'center',
    flexShrink:     0,
  },
  numDone: {
    backgroundColor: Colors.teal,
  },
  numActive: {
    backgroundColor: 'rgba(55,138,221,0.3)',
    borderWidth:     1,
    borderColor:     '#378ADD',
  },
  numText: {
    fontFamily: Typography.sansMedium,
    fontSize:   9,
    color:      '#5F8BAD',
  },
  numTextActive: { color: '#85B7EB' },
  stepTitle: {
    flex:       1,
    fontFamily: Typography.sans,
    fontSize:   Typography.sizes.sm,
    color:      '#5F8BAD',
  },
  stepTitleDone:   { color: Colors.teal                },
  stepTitleActive: { color: '#85B7EB', fontFamily: Typography.sansMedium },
  stepTitleFuture: { color: '#5F8BAD' },
  stepTime: {
    fontFamily: Typography.sans,
    fontSize:   Typography.sizes.xs,
    color:      '#378ADD',
    flexShrink: 0,
  },
  ctaBtn: {
    backgroundColor: '#185FA5',
    borderRadius:    BorderRadius.sm,
    paddingVertical: 11,
    alignItems:      'center',
  },
  ctaBtnText: {
    fontFamily: Typography.sansMedium,
    fontSize:   Typography.sizes.sm,
    color:      '#B5D4F4',
  },
  allDoneRow: {
    flexDirection:   'row',
    alignItems:      'center',
    justifyContent:  'center',
    gap:             Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  allDoneText: {
    fontFamily: Typography.sansMedium,
    fontSize:   Typography.sizes.sm,
    color:      Colors.teal,
  },
});

// ─────────────────────────────────────────────────────────────
// STATS ROW — bedtime / wake time / efficiency
// ─────────────────────────────────────────────────────────────
function StatsRow() {
  const stats = [
    { label: 'Bedtime',    value: '10:52' },
    { label: 'Wake time',  value: '5:20'  },
    { label: 'Efficiency', value: '94%'   },
  ];

  return (
    <View style={statStyles.row}>
      {stats.map((s, i) => (
        <View
          key={s.label}
          style={[
            statStyles.cell,
            i < stats.length - 1 && statStyles.cellBorder,
          ]}
        >
          <Text style={statStyles.value}>{s.value}</Text>
          <Text style={statStyles.label}>{s.label}</Text>
        </View>
      ))}
    </View>
  );
}

const statStyles = StyleSheet.create({
  row: {
    flexDirection:   'row',
    backgroundColor: '#0C1E30',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(24,95,165,0.18)',
  },
  cell: {
    flex:            1,
    alignItems:      'center',
    paddingVertical: Spacing.sm + 2,
  },
  cellBorder: {
    borderRightWidth: 1,
    borderRightColor: 'rgba(24,95,165,0.18)',
  },
  value: {
    fontFamily: Typography.serif,
    fontSize:   Typography.sizes.lg,
    color:      '#85B7EB',
  },
  label: {
    fontFamily: Typography.sans,
    fontSize:   Typography.sizes.xs,
    color:      '#378ADD',
    marginTop:  2,
  },
});

// ─────────────────────────────────────────────────────────────
// MAIN SCREEN COMPONENT
// ─────────────────────────────────────────────────────────────
export default function SleepScreen() {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>

      {/* ── Top nav ─────────────────────────────────────── */}
      <View style={styles.nav}>
        <TouchableOpacity style={styles.navBtn} activeOpacity={0.7}>
          <Ionicons name="home-outline" size={18} color="#378ADD" />
        </TouchableOpacity>

        <Text style={styles.navTitle}>Sleep health</Text>

        <TouchableOpacity style={styles.navBtn} activeOpacity={0.7}>
          <Ionicons name="time-outline" size={18} color="#378ADD" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >

        {/* ── Score hero ───────────────────────────────── */}
        <LinearGradient colors={['#0C1E30', '#07111E']} style={styles.hero}>
          <ScoreRing score={SLEEP_SCORE} />
        </LinearGradient>

        {/* ── Stats row ────────────────────────────────── */}
        <StatsRow />

        {/* ── Sections ─────────────────────────────────── */}
        <View style={styles.body}>
          <SectionLabel text="Sleep stages" />
          <StagesCard />

          <SectionLabel text="7-day sleep duration" />
          <WeeklyChartCard />

          <SectionLabel text="Mia's insights" />
          <InsightsCard />

          <SectionLabel text="Tonight's wind-down · CBT-I" />
          <WindDownCard />
        </View>

        <View style={{ height: Spacing.xl }} />
      </ScrollView>

    </SafeAreaView>
  );
}

// ─────────────────────────────────────────────────────────────
// SCREEN-LEVEL STYLES
// ─────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  safe: {
    flex:            1,
    backgroundColor: '#07111E',  // deep navy — different from home screen teal-black
  },
  nav: {
    flexDirection:   'row',
    alignItems:      'center',
    justifyContent:  'space-between',
    paddingHorizontal: Spacing.screenPadding,
    paddingTop:      Spacing.sm,
    paddingBottom:   Spacing.sm,
    backgroundColor: '#0C1E30',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(24,95,165,0.18)',
  },
  navBtn: {
    width:          32,
    height:         32,
    borderRadius:   16,
    backgroundColor:'rgba(24,95,165,0.18)',
    alignItems:     'center',
    justifyContent: 'center',
  },
  navTitle: {
    fontFamily: Typography.serif,
    fontSize:   Typography.sizes.lg,
    color:      '#C8DCEE',
  },
  hero: {
    alignItems: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: Spacing.lg,
  },
  body: {
    paddingHorizontal: Spacing.screenPadding,
  },
});

// ─────────────────────────────────────────────────────────────
// src/screens/ProfileScreen.tsx — your account, settings, data (live)
// ─────────────────────────────────────────────────────────────
import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Switch, Alert, Share, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Typography, Spacing, BorderRadius } from '../theme';
import { useAuth } from '../hooks/useAuth';
import { moodAPI, journalAPI, medicationAPI, userAPI, errorMessage, Reminders } from '../services/api';
import { localDateISO, monthYear } from '../utils/date';

const HELPLINE_TEL = 'tel:+254722178177';
const MIA_STYLES = [
  { id: 'warm', label: 'Warm' },
  { id: 'clinical', label: 'Clinical' },
  { id: 'motivational', label: 'Motivational' },
];

type RowProps = {
  icon: string; iconBg: string; iconColor: string;
  label: string; sublabel?: string; value?: string;
  toggle?: { on: boolean; set: (v: boolean) => void };
  onPress?: () => void; destructive?: boolean;
};

function SettingRow({ icon, iconBg, iconColor, label, sublabel, value, toggle, onPress, destructive }: RowProps) {
  return (
    <TouchableOpacity style={rs.row} onPress={toggle ? undefined : onPress} activeOpacity={toggle || !onPress ? 1 : 0.7}>
      <View style={[rs.icon, { backgroundColor: iconBg }]}>
        <Ionicons name={icon as never} size={16} color={iconColor} />
      </View>
      <View style={rs.labels}>
        <Text style={[rs.label, destructive && { color: Colors.error }]}>{label}</Text>
        {sublabel ? <Text style={rs.sub}>{sublabel}</Text> : null}
      </View>
      {toggle ? (
        <Switch
          value={toggle.on}
          onValueChange={toggle.set}
          trackColor={{ false: Colors.bgInput, true: Colors.teal }}
          thumbColor={toggle.on ? Colors.bgDark : Colors.textMuted}
        />
      ) : value ? (
        <Text style={rs.value}>{value}</Text>
      ) : onPress ? (
        <Ionicons name="chevron-forward" size={14} color={Colors.textFaint} />
      ) : null}
    </TouchableOpacity>
  );
}
const rs = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: 12 },
  icon: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  labels: { flex: 1 },
  label: { fontFamily: Typography.sans, fontSize: Typography.sizes.md, color: Colors.textPrimary },
  sub: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textMuted, marginTop: 1 },
  value: { fontFamily: Typography.sans, fontSize: Typography.sizes.sm, color: Colors.textMuted },
});

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const kids = React.Children.toArray(children);
  return (
    <View style={gs.wrap}>
      <Text style={gs.title}>{title}</Text>
      <View style={gs.card}>
        {kids.map((child, i) => (
          <View key={i}>
            {child}
            {i < kids.length - 1 && <View style={gs.divider} />}
          </View>
        ))}
      </View>
    </View>
  );
}
const gs = StyleSheet.create({
  wrap: { marginBottom: Spacing.md },
  title: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: Spacing.xs, paddingHorizontal: 2 },
  card: { backgroundColor: Colors.bgCard, borderRadius: BorderRadius.lg, borderWidth: 1, borderColor: Colors.border, paddingHorizontal: Spacing.md },
  divider: { height: 1, backgroundColor: Colors.borderLight, marginLeft: 44 },
});

function Stat({ value, label, color }: { value: string; label: string; color: string }) {
  return (
    <View style={st.pill}>
      <Text style={[st.value, { color }]}>{value}</Text>
      <Text style={st.label}>{label}</Text>
    </View>
  );
}
const st = StyleSheet.create({
  pill: { flex: 1, alignItems: 'center', paddingVertical: Spacing.sm },
  value: { fontFamily: Typography.serif, fontSize: Typography.sizes.xl },
  label: { fontFamily: Typography.sans, fontSize: 10, color: Colors.textMuted, marginTop: 2, textAlign: 'center' },
});

const initials = (name?: string) =>
  (name ?? '').split(' ').filter(Boolean).slice(0, 2).map(w => w[0]?.toUpperCase()).join('') || '?';

// ─────────────────────────────────────────────────────────────
export default function ProfileScreen() {
  const { user, logout, updateUser } = useAuth();

  const reminders: Reminders = {
    morning: user?.onboarding?.reminders?.morning ?? true,
    meds:    user?.onboarding?.reminders?.meds    ?? true,
    evening: user?.onboarding?.reminders?.evening ?? false,
    weekly:  user?.onboarding?.reminders?.weekly  ?? true,
  };
  const haptics      = user?.preferences?.haptics ?? true;
  const shareWithMia = user?.preferences?.shareWithMia ?? true;
  const miaStyle     = MIA_STYLES.find(s => s.id === (user?.preferences?.miaStyle ?? 'warm')) ?? MIA_STYLES[0];

  const [stats, setStats] = useState({ mood: '–', journal: '–', meds: '–', streak: String(user?.streak?.current ?? 0) });

  useEffect(() => {
    let alive = true;
    const weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate() - 6);
    const since = localDateISO(weekAgo);

    moodAPI.getStats().then(s => {
      if (alive && s.weekAverage) setStats(p => ({ ...p, mood: String(Math.round((s.weekAverage! / 5) * 100)) }));
    }).catch(() => undefined);
    journalAPI.getAll(1).then(entries => {
      const days = new Set(entries.filter(e => e.date >= since).map(e => e.date)).size;
      if (alive) setStats(p => ({ ...p, journal: String(days) }));
    }).catch(() => undefined);
    medicationAPI.getAdherence(7).then(a => {
      if (alive && a.totalDue > 0) setStats(p => ({ ...p, meds: `${a.adherencePct}%` }));
    }).catch(() => undefined);
    return () => { alive = false; };
  }, []);

  // Optimistic: the switch moves instantly; if the server refuses we put it back
  const savePrefs = useCallback(async (patch: Parameters<typeof userAPI.updatePreferences>[0]) => {
    try { updateUser(await userAPI.updatePreferences(patch)); }
    catch (err) { Alert.alert('Could not save', errorMessage(err)); }
  }, [updateUser]);

  const setReminder = (key: keyof Reminders) => (on: boolean) => {
    updateUser({ onboarding: { ...(user?.onboarding ?? { completed: true }), reminders: { ...reminders, [key]: on } } });
    savePrefs({ reminders: { [key]: on } });
  };

  const chooseStyle = () =>
    Alert.alert('How should Mia talk to you?', undefined, [
      ...MIA_STYLES.map(s => ({ text: s.label, onPress: () => savePrefs({ miaStyle: s.id }) })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);

  const exportData = async () => {
    try {
      const data = await userAPI.exportData();
      await Share.share({ title: 'MindLink data export', message: JSON.stringify(data, null, 2) });
    } catch (err) { Alert.alert('Export failed', errorMessage(err)); }
  };

  const deleteAccount = () =>
    Alert.alert(
      'Delete your account?',
      'This permanently erases your mood logs, journal, medications and chats from MindLink. It cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete everything', style: 'destructive',
          onPress: async () => {
            try { await userAPI.deleteAccount(); await logout(); }
            catch (err) { Alert.alert('Could not delete', errorMessage(err)); }
          },
        },
      ],
    );

  const signOut = () =>
    Alert.alert('Sign out', 'You can sign back in any time.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => { void logout(); } },
    ]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>

        <LinearGradient colors={['#0F2219', Colors.bgDark]} style={styles.hero}>
          <View style={styles.avatarRing}>
            <View style={styles.avatar}><Text style={styles.avatarText}>{initials(user?.name)}</Text></View>
          </View>
          <Text style={styles.name}>{user?.name ?? ''}</Text>
          <Text style={styles.email}>{user?.email ?? ''}</Text>
          <View style={styles.streakBadge}>
            <Ionicons name="star" size={12} color={Colors.teal} />
            <Text style={styles.streakText}>{user?.streak?.current ?? 0}-day wellness streak</Text>
          </View>
          {user?.createdAt ? <Text style={styles.since}>Member since {monthYear(new Date(user.createdAt))}</Text> : null}
        </LinearGradient>

        <View style={styles.body}>
          <View style={styles.statsCard}>
            <Text style={styles.statsTitle}>This week</Text>
            <View style={styles.statsRow}>
              <Stat value={stats.mood}    label="Mood avg"      color={Colors.teal} />
              <View style={styles.statsDivider} />
              <Stat value={stats.journal} label="Journal days"  color="#378ADD" />
              <View style={styles.statsDivider} />
              <Stat value={stats.meds}    label="Med adherence" color={Colors.warning} />
              <View style={styles.statsDivider} />
              <Stat value={stats.streak}  label="Day streak"    color="#639922" />
            </View>
          </View>

          <Group title="Reminders">
            <SettingRow icon="sunny-outline"    iconBg="rgba(186,117,23,0.15)" iconColor={Colors.warning} label="Morning check-in"     sublabel="Daily at 8:00 AM"       toggle={{ on: reminders.morning, set: setReminder('morning') }} />
            <SettingRow icon="medical-outline"  iconBg="rgba(29,158,117,0.15)" iconColor={Colors.teal}    label="Medication reminders" sublabel="At your dose times"      toggle={{ on: reminders.meds,    set: setReminder('meds') }} />
            <SettingRow icon="moon-outline"     iconBg="rgba(24,95,165,0.15)"  iconColor="#378ADD"        label="Sleep wind-down"      sublabel="Daily at 9:30 PM"       toggle={{ on: reminders.evening, set: setReminder('evening') }} />
            <SettingRow icon="bar-chart-outline" iconBg="rgba(99,153,34,0.15)" iconColor="#639922"        label="Weekly summary"       sublabel="Sundays at 10:00 AM"    toggle={{ on: reminders.weekly,  set: setReminder('weekly') }} />
          </Group>

          <Group title="Mia">
            <SettingRow icon="chatbubble-outline" iconBg="rgba(29,158,117,0.15)" iconColor={Colors.teal} label="Mia's tone" value={miaStyle.label} onPress={chooseStyle} />
            <SettingRow icon="analytics-outline"  iconBg="rgba(24,95,165,0.15)"  iconColor="#378ADD"     label="Let Mia use my data" sublabel="Mood, sleep and journal themes" toggle={{ on: shareWithMia, set: v => savePrefs({ shareWithMia: v }) }} />
            <SettingRow icon="phone-portrait-outline" iconBg="rgba(29,158,117,0.15)" iconColor={Colors.teal} label="Haptic feedback" toggle={{ on: haptics, set: v => savePrefs({ haptics: v }) }} />
          </Group>

          <Group title="Need to talk to a person?">
            <SettingRow icon="call-outline" iconBg="rgba(226,75,74,0.12)" iconColor={Colors.error} label="Befrienders Kenya" sublabel="+254 722 178 177 · tap to call" onPress={() => Linking.openURL(HELPLINE_TEL)} />
          </Group>

          <Group title="Privacy & data">
            <SettingRow icon="download-outline" iconBg="rgba(99,153,34,0.15)" iconColor="#639922" label="Export my data" sublabel="Share a copy as JSON" onPress={exportData} />
            <SettingRow icon="trash-outline" iconBg="rgba(226,75,74,0.12)" iconColor={Colors.error} label="Delete my account" destructive onPress={deleteAccount} />
          </Group>

          <Group title="About">
            <SettingRow icon="information-circle-outline" iconBg="rgba(29,158,117,0.15)" iconColor={Colors.teal} label="Version" value="1.0.0" />
            <SettingRow icon="heart-outline" iconBg="rgba(226,75,74,0.12)" iconColor={Colors.error} label="Made in Kenya" value="Nairobi" />
          </Group>

          <TouchableOpacity style={styles.signOut} onPress={signOut} activeOpacity={0.8}>
            <Ionicons name="log-out-outline" size={18} color={Colors.error} />
            <Text style={styles.signOutText}>Sign out</Text>
          </TouchableOpacity>
          <Text style={styles.footer}>MindLink supports your wellbeing but is not a medical service.{'\n'}If you are in crisis, please contact a helpline or emergency services.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bgDark },
  content: { paddingBottom: Spacing.xxl },
  hero: { alignItems: 'center', paddingTop: Spacing.lg, paddingBottom: Spacing.xl, paddingHorizontal: Spacing.screenPadding },
  avatarRing: { width: 84, height: 84, borderRadius: 42, borderWidth: 2, borderColor: Colors.teal, alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.md },
  avatar: { width: 70, height: 70, borderRadius: 35, backgroundColor: Colors.teal, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: Typography.serif, fontSize: Typography.sizes.xl, color: Colors.bgDark },
  name: { fontFamily: Typography.serif, fontSize: Typography.sizes.xxl, color: Colors.textPrimary, marginBottom: 2 },
  email: { fontFamily: Typography.sans, fontSize: Typography.sizes.sm, color: Colors.textMuted, marginBottom: Spacing.sm },
  streakBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: Colors.tealFaint, borderWidth: 1, borderColor: Colors.border, borderRadius: BorderRadius.full, paddingHorizontal: 10, paddingVertical: 4, marginBottom: Spacing.xs },
  streakText: { fontFamily: Typography.sans, fontSize: Typography.sizes.sm, color: Colors.tealLight },
  since: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textFaint },
  body: { paddingHorizontal: Spacing.screenPadding },
  statsCard: { backgroundColor: Colors.bgCard, borderRadius: BorderRadius.lg, borderWidth: 1, borderColor: Colors.border, padding: Spacing.md, marginBottom: Spacing.lg },
  statsTitle: { fontFamily: Typography.sansMedium, fontSize: Typography.sizes.xs, color: Colors.textMuted, marginBottom: Spacing.sm, textTransform: 'uppercase', letterSpacing: 0.7 },
  statsRow: { flexDirection: 'row' },
  statsDivider: { width: 1, backgroundColor: Colors.borderLight, marginVertical: Spacing.xs },
  signOut: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs, borderWidth: 1, borderColor: 'rgba(226,75,74,0.35)', borderRadius: BorderRadius.md, paddingVertical: 14, marginBottom: Spacing.md },
  signOutText: { fontFamily: Typography.sansMedium, fontSize: Typography.sizes.md, color: Colors.error },
  footer: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textFaint, textAlign: 'center', lineHeight: 18 },
});

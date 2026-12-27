// ─────────────────────────────────────────────────────────────
// src/screens/MedicationScreen.tsx — medicines, today's doses, adherence (live data)
// ─────────────────────────────────────────────────────────────
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, TextInput,
  Modal, KeyboardAvoidingView, Alert, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { Colors, Typography, Spacing, BorderRadius } from '../theme';
import ProgressRing from '../components/ProgressRing';
import { medicationAPI, errorMessage, Medication, DoseLog, Frequency } from '../services/api';

const FREQUENCIES: { id: Frequency; label: string; times: string[] }[] = [
  { id: 'daily',       label: 'Once daily',  times: ['9:00 AM'] },
  { id: 'twice_daily', label: 'Twice daily', times: ['9:00 AM', '9:00 PM'] },
  { id: 'weekly',      label: 'Once a week', times: ['9:00 AM'] },
  { id: 'as_needed',   label: 'As needed',   times: [] },
];
const MED_COLORS = [Colors.teal, '#378ADD', '#639922', Colors.warning, Colors.error, '#9B59B6', '#5F8BAD', Colors.tealLight];

const dosesPerDay = (m: Medication) => (m.frequency === 'twice_daily' ? 2 : 1);

// ─────────────────────────────────────────────────────────────
function DoseRow({ med, taken, busy, onMarkDone }: { med: Medication; taken: number; busy: boolean; onMarkDone: () => void }) {
  const need = dosesPerDay(med);
  const done = taken >= need;
  return (
    <View style={[ds.card, done && ds.cardDone]}>
      <View style={[ds.bar, { backgroundColor: med.color }]} />
      <View style={ds.info}>
        <Text style={ds.name}>{med.name}</Text>
        <Text style={ds.sub}>
          {[med.dosage, med.times.join(' & ')].filter(Boolean).join(' · ')}
          {need > 1 ? `  (${Math.min(taken, need)}/${need} taken)` : ''}
        </Text>
      </View>
      {done ? (
        <View style={ds.doneBadge}>
          <Ionicons name="checkmark-circle" size={18} color={Colors.teal} />
          <Text style={ds.doneText}>Done</Text>
        </View>
      ) : (
        <TouchableOpacity style={[ds.btn, { backgroundColor: med.color }, busy && { opacity: 0.6 }]} onPress={onMarkDone} disabled={busy} activeOpacity={0.85}>
          {busy ? <ActivityIndicator size="small" color={Colors.bgDark} /> : <Text style={ds.btnText}>Mark taken</Text>}
        </TouchableOpacity>
      )}
    </View>
  );
}
const ds = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, backgroundColor: Colors.bgCard, borderRadius: BorderRadius.md, borderWidth: 1, borderColor: Colors.border, overflow: 'hidden', marginBottom: Spacing.xs },
  cardDone: { opacity: 0.65 },
  bar: { width: 4, alignSelf: 'stretch' },
  info: { flex: 1, paddingVertical: Spacing.sm + 2 },
  name: { fontFamily: Typography.sansMedium, fontSize: Typography.sizes.sm, color: Colors.textPrimary },
  sub: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textMuted, marginTop: 1 },
  doneBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingRight: Spacing.sm },
  doneText: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.teal },
  btn: { minWidth: 92, alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: BorderRadius.sm, marginRight: Spacing.sm },
  btnText: { fontFamily: Typography.sansMedium, fontSize: Typography.sizes.xs, color: Colors.bgDark },
});

// ─────────────────────────────────────────────────────────────
type NewMed = Pick<Medication, 'name' | 'dosage' | 'frequency' | 'times' | 'color' | 'notes'>;

function AddMedModal({ visible, onClose, onSave }: { visible: boolean; onClose: () => void; onSave: (m: NewMed) => Promise<void> }) {
  const [name, setName]         = useState('');
  const [dosage, setDosage]     = useState('');
  const [freq, setFreq]         = useState<Frequency>('daily');
  const [notes, setNotes]       = useState('');
  const [colorIdx, setColorIdx] = useState(0);
  const [saving, setSaving]     = useState(false);

  const reset = () => { setName(''); setDosage(''); setFreq('daily'); setNotes(''); setColorIdx(0); };

  const submit = async () => {
    if (!name.trim()) { Alert.alert('Name required', 'Please enter the medication name.'); return; }
    const chosen = FREQUENCIES.find(f => f.id === freq) ?? FREQUENCIES[0];
    setSaving(true);
    try {
      await onSave({ name: name.trim(), dosage: dosage.trim(), frequency: freq, times: chosen.times, color: MED_COLORS[colorIdx], notes: notes.trim() });
      reset();
      onClose();
    } catch (err) {
      Alert.alert('Could not save', errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={ms.safe} edges={['top', 'bottom']}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          <ScrollView contentContainerStyle={ms.content} keyboardShouldPersistTaps="handled">
            <View style={ms.header}>
              <Text style={ms.title}>Add medication</Text>
              <TouchableOpacity onPress={onClose} style={ms.closeBtn} activeOpacity={0.7}>
                <Ionicons name="close" size={20} color={Colors.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={ms.label}>Medication name *</Text>
            <TextInput style={ms.input} placeholder="e.g. Sertraline" placeholderTextColor={Colors.textFaint} value={name} onChangeText={setName} selectionColor={Colors.teal} />

            <Text style={ms.label}>Dosage</Text>
            <TextInput style={ms.input} placeholder="e.g. 50mg" placeholderTextColor={Colors.textFaint} value={dosage} onChangeText={setDosage} selectionColor={Colors.teal} />

            <Text style={ms.label}>How often</Text>
            <View style={ms.freqRow}>
              {FREQUENCIES.map(f => (
                <TouchableOpacity key={f.id} style={[ms.freqBtn, freq === f.id && ms.freqBtnActive]} onPress={() => setFreq(f.id)} activeOpacity={0.8}>
                  <Text style={[ms.freqLabel, freq === f.id && ms.freqLabelActive]}>{f.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={ms.label}>Colour</Text>
            <View style={ms.colorsRow}>
              {MED_COLORS.map((c, i) => (
                <TouchableOpacity key={c} style={[ms.colorDot, { backgroundColor: c }, colorIdx === i && ms.colorDotOn]} onPress={() => setColorIdx(i)} activeOpacity={0.8} />
              ))}
            </View>

            <Text style={ms.label}>Notes</Text>
            <TextInput style={[ms.input, ms.inputMulti]} placeholder="e.g. Take with food" placeholderTextColor={Colors.textFaint} value={notes} onChangeText={setNotes} multiline selectionColor={Colors.teal} />

            <TouchableOpacity style={[ms.saveBtn, saving && { opacity: 0.6 }]} onPress={submit} disabled={saving} activeOpacity={0.85}>
              {saving ? <ActivityIndicator size="small" color={Colors.bgDark} /> : <Text style={ms.saveText}>Add medication</Text>}
            </TouchableOpacity>
            <Text style={ms.disclaimer}>MindLink helps you remember — it never gives medical advice. Follow your doctor's instructions.</Text>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}
const ms = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bgDark },
  content: { padding: Spacing.screenPadding, paddingBottom: Spacing.xxl },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.lg },
  title: { fontFamily: Typography.serif, fontSize: Typography.sizes.xl, color: Colors.textPrimary },
  closeBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.bgCard, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.border },
  label: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.7, marginBottom: Spacing.xs, marginTop: Spacing.md },
  input: { backgroundColor: Colors.bgCard, borderWidth: 1, borderColor: Colors.border, borderRadius: BorderRadius.md, paddingHorizontal: Spacing.md, paddingVertical: 12, fontFamily: Typography.sans, fontSize: Typography.sizes.md, color: Colors.textPrimary },
  inputMulti: { minHeight: 80, textAlignVertical: 'top' },
  freqRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  freqBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: BorderRadius.full, borderWidth: 1, borderColor: Colors.border, backgroundColor: Colors.bgCard },
  freqBtnActive: { backgroundColor: Colors.tealFaint, borderColor: Colors.teal },
  freqLabel: { fontFamily: Typography.sans, fontSize: Typography.sizes.sm, color: Colors.textMuted },
  freqLabelActive: { fontFamily: Typography.sansMedium, color: Colors.teal },
  colorsRow: { flexDirection: 'row', gap: Spacing.sm, flexWrap: 'wrap' },
  colorDot: { width: 28, height: 28, borderRadius: 14 },
  colorDotOn: { borderWidth: 3, borderColor: Colors.textPrimary },
  saveBtn: { backgroundColor: Colors.teal, borderRadius: BorderRadius.md, paddingVertical: 14, alignItems: 'center', marginTop: Spacing.lg, minHeight: 50, justifyContent: 'center' },
  saveText: { fontFamily: Typography.sansMedium, fontSize: Typography.sizes.md, color: Colors.bgDark },
  disclaimer: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textFaint, textAlign: 'center', marginTop: Spacing.md, lineHeight: 16 },
});

// ─────────────────────────────────────────────────────────────
export default function MedicationScreen() {
  const navigation = useNavigation();
  const [meds, setMeds]         = useState<Medication[]>([]);
  const [doses, setDoses]       = useState<DoseLog[]>([]);
  const [adherence, setAdh]     = useState<number | null>(null);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');
  const [showModal, setModal]   = useState(false);
  const [busyId, setBusyId]     = useState<string | null>(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const [m, d, a] = await Promise.all([medicationAPI.getAll(), medicationAPI.getTodayDoses(), medicationAPI.getAdherence(7)]);
      setMeds(m); setDoses(d); setAdh(a.adherencePct);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const takenFor = useCallback((id: string) => doses.filter(d => d.medication === id).length, [doses]);
  const dueMeds  = useMemo(() => meds.filter(m => m.frequency !== 'as_needed'), [meds]);
  const dueTotal = dueMeds.reduce((n, m) => n + dosesPerDay(m), 0);
  const takenTotal = dueMeds.reduce((n, m) => n + Math.min(takenFor(m._id), dosesPerDay(m)), 0);

  const markTaken = async (med: Medication) => {
    setBusyId(med._id);
    try {
      const taken = takenFor(med._id);
      const dose = await medicationAPI.logDose(med._id, med.times[taken] ?? med.times[0]);
      setDoses(prev => [...prev, dose]);
      medicationAPI.getAdherence(7).then(a => setAdh(a.adherencePct)).catch(() => undefined);
    } catch (err) {
      Alert.alert('Could not log dose', errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const addMed = async (m: NewMed) => { const created = await medicationAPI.add(m); setMeds(prev => [created, ...prev]); };

  const removeMed = (med: Medication) =>
    Alert.alert('Remove medication', `Remove ${med.name}? Your past dose history is kept.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove', style: 'destructive',
        onPress: async () => {
          try { await medicationAPI.delete(med._id); setMeds(prev => prev.filter(x => x._id !== med._id)); }
          catch (err) { Alert.alert('Could not remove', errorMessage(err)); }
        },
      },
    ]);

  const pct   = adherence ?? 0;
  const color = pct >= 80 ? Colors.teal : pct >= 60 ? Colors.warning : Colors.error;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <LinearGradient colors={[Colors.bgCard, Colors.bgDark]} style={styles.header}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()} activeOpacity={0.7}>
            <Ionicons name="arrow-back" size={20} color={Colors.textMuted} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle}>Medications</Text>
            <Text style={styles.headerSub}>{loading ? 'Loading…' : `${takenTotal} of ${dueTotal} taken today`}</Text>
          </View>
          <TouchableOpacity style={styles.addBtn} onPress={() => setModal(true)} activeOpacity={0.85}>
            <Ionicons name="add" size={22} color={Colors.bgDark} />
          </TouchableOpacity>
        </LinearGradient>

        <View style={styles.body}>
          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity onPress={load} activeOpacity={0.8}><Text style={styles.retry}>Try again</Text></TouchableOpacity>
            </View>
          ) : null}

          <View style={styles.summary}>
            <ProgressRing progress={pct} size={96} stroke={9} color={color} trackColor="rgba(29,158,117,0.15)">
              <Text style={[styles.ringNum, { color }]}>{adherence === null ? '–' : `${pct}%`}</Text>
              <Text style={styles.ringSub}>this week</Text>
            </ProgressRing>
            <View style={styles.stats}>
              <View style={styles.stat}><Text style={styles.statNum}>{meds.length}</Text><Text style={styles.statLabel}>Medications</Text></View>
              <View style={[styles.stat, styles.statMid]}><Text style={[styles.statNum, { color: Colors.teal }]}>{takenTotal}</Text><Text style={styles.statLabel}>Taken today</Text></View>
              <View style={styles.stat}><Text style={[styles.statNum, { color: Colors.warning }]}>{Math.max(0, dueTotal - takenTotal)}</Text><Text style={styles.statLabel}>Still due</Text></View>
            </View>
          </View>

          {dueMeds.length > 0 && (
            <>
              <Text style={styles.sectionLabel}>Due today</Text>
              {dueMeds.map(med => (
                <DoseRow key={med._id} med={med} taken={takenFor(med._id)} busy={busyId === med._id} onMarkDone={() => markTaken(med)} />
              ))}
            </>
          )}

          <Text style={[styles.sectionLabel, { marginTop: Spacing.md }]}>Your medications</Text>
          {loading ? (
            <ActivityIndicator color={Colors.teal} style={{ marginTop: Spacing.lg }} />
          ) : meds.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>💊</Text>
              <Text style={styles.emptyTitle}>No medications yet</Text>
              <Text style={styles.emptySub}>Tap + to add one and get reminders.</Text>
            </View>
          ) : (
            meds.map(med => (
              <View key={med._id} style={styles.medRow}>
                <View style={[styles.medDot, { backgroundColor: med.color }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.medName}>{med.name}</Text>
                  <Text style={styles.medDetail}>
                    {[med.dosage, FREQUENCIES.find(f => f.id === med.frequency)?.label].filter(Boolean).join(' · ')}
                  </Text>
                  {med.notes ? <Text style={styles.medNotes}>{med.notes}</Text> : null}
                </View>
                <TouchableOpacity onPress={() => removeMed(med)} style={styles.trash} activeOpacity={0.7}>
                  <Ionicons name="trash-outline" size={16} color={Colors.error} />
                </TouchableOpacity>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      <AddMedModal visible={showModal} onClose={() => setModal(false)} onSave={addMed} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bgDark },
  content: { paddingBottom: Spacing.xxl },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.screenPadding, paddingTop: Spacing.sm, paddingBottom: Spacing.lg },
  backBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: Colors.bgInput, borderWidth: 1, borderColor: Colors.border, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontFamily: Typography.serif, fontSize: Typography.sizes.xxl, color: Colors.textPrimary },
  headerSub: { fontFamily: Typography.sans, fontSize: Typography.sizes.sm, color: Colors.textMuted, marginTop: 2 },
  addBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.teal, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: Spacing.screenPadding },
  errorBox: { backgroundColor: 'rgba(226,75,74,0.10)', borderWidth: 1, borderColor: 'rgba(226,75,74,0.35)', borderRadius: BorderRadius.md, padding: Spacing.md, marginBottom: Spacing.md, gap: Spacing.xs },
  errorText: { fontFamily: Typography.sans, fontSize: Typography.sizes.sm, color: Colors.error, lineHeight: 18 },
  retry: { fontFamily: Typography.sansMedium, fontSize: Typography.sizes.sm, color: Colors.tealLight },
  summary: { flexDirection: 'row', gap: Spacing.md, alignItems: 'center', backgroundColor: Colors.bgCard, borderRadius: BorderRadius.lg, borderWidth: 1, borderColor: Colors.border, padding: Spacing.md, marginBottom: Spacing.md },
  ringNum: { fontFamily: Typography.serif, fontSize: Typography.sizes.xl },
  ringSub: { fontFamily: Typography.sans, fontSize: 10, color: Colors.textMuted },
  stats: { flex: 1, flexDirection: 'row' },
  stat: { flex: 1, alignItems: 'center' },
  statMid: { borderLeftWidth: 1, borderRightWidth: 1, borderColor: Colors.borderLight },
  statNum: { fontFamily: Typography.serif, fontSize: Typography.sizes.xl, color: Colors.textPrimary },
  statLabel: { fontFamily: Typography.sans, fontSize: 10, color: Colors.textMuted, marginTop: 2, textAlign: 'center' },
  sectionLabel: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: Spacing.sm },
  empty: { alignItems: 'center', paddingVertical: Spacing.xl, gap: Spacing.sm },
  emptyIcon: { fontSize: 40 },
  emptyTitle: { fontFamily: Typography.serif, fontSize: Typography.sizes.xl, color: Colors.textPrimary },
  emptySub: { fontFamily: Typography.sans, fontSize: Typography.sizes.sm, color: Colors.textMuted },
  medRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, backgroundColor: Colors.bgCard, borderRadius: BorderRadius.md, borderWidth: 1, borderColor: Colors.border, padding: Spacing.sm + 2, marginBottom: Spacing.xs },
  medDot: { width: 10, height: 10, borderRadius: 5 },
  medName: { fontFamily: Typography.sansMedium, fontSize: Typography.sizes.sm, color: Colors.textPrimary },
  medDetail: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textMuted, marginTop: 1 },
  medNotes: { fontFamily: Typography.sans, fontSize: Typography.sizes.xs, color: Colors.textFaint, marginTop: 1 },
  trash: { padding: Spacing.xs },
});

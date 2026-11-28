import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, ACTIVITY_FACTORS } from '../../constants/theme';
import CyberInput from '../ui/CyberInput';
import { SectionHeader } from '../ui/LayoutComponents';
import { CalculationResult, Patient, RecordFormData } from '../../types';
import { safeSelection } from '../../lib/haptics';

interface Props {
  patient: Partial<Patient>;
  setPatient: (p: Partial<Patient>) => void;
  form: Partial<RecordFormData>;
  setForm: (f: Partial<RecordFormData>) => void;
  results?: CalculationResult | null;
}

export default function ScannerTab({ patient, setPatient, form, setForm, results }: Props) {
  return (
    <View style={styles.section}>
      <SectionHeader title="IDENTIDAD Y BIOMETRÍA" icon="skull" color={COLORS.crimson} />

      <View style={styles.identityCard}>
        <View style={styles.row}>
          <CyberInput
            label="NOMBRE DEL SUJETO"
            value={patient.full_name}
            onChange={(v) => setPatient({ ...patient, full_name: v })}
            placeholder="Ej. Juan Pérez"
          />
        </View>
        <View style={styles.row}>
          <CyberInput
            label="EDAD (AÑOS)"
            value={patient.age ? String(patient.age) : ''}
            onChange={(v) => setPatient({ ...patient, age: parseInt(v, 10) || 0 })}
            placeholder="0"
            keyboardType="numeric"
          />
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>GENOTIPO / SEXO</Text>
            <View style={styles.miniBtnRow}>
              <TouchableOpacity
                style={[styles.miniBtn, patient.sex === 'M' && styles.activeMiniBtn]}
                onPress={() => {
                  safeSelection();
                  setPatient({ ...patient, sex: 'M' });
                }}
              >
                <Text
                  style={[styles.miniBtnText, patient.sex === 'M' && styles.activeMiniBtnText]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  ♂ MASC (XY)
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.miniBtn, patient.sex === 'F' && styles.activeMiniBtn]}
                onPress={() => {
                  safeSelection();
                  setPatient({ ...patient, sex: 'F' });
                }}
              >
                <Text
                  style={[styles.miniBtnText, patient.sex === 'F' && styles.activeMiniBtnText]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  ♀ FEM (XX)
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.row}>
        <CyberInput
          label="PESO (KG)"
          value={form.weight_kg}
          onChange={(v) => setForm({ ...form, weight_kg: v })}
          placeholder="0.0"
          keyboardType="decimal-pad"
        />
        <CyberInput
          label="TALLA (CM)"
          value={form.height_cm}
          onChange={(v) => setForm({ ...form, height_cm: v })}
          placeholder="0"
          keyboardType="decimal-pad"
        />
      </View>

      <View style={styles.row}>
        <CyberInput
          label="CINTURA (CM)"
          value={form.waist_cm}
          onChange={(v) => setForm({ ...form, waist_cm: v })}
          placeholder="0"
          keyboardType="decimal-pad"
        />
        <CyberInput
          label="FACTOR ACT. FÍSICA"
          value={form.activity_factor}
          onChange={(v) => setForm({ ...form, activity_factor: v })}
          placeholder="1.2"
          keyboardType="decimal-pad"
        />
      </View>

      <View style={styles.activityBox}>
        <Text style={styles.inputLabel}>NIVEL DE ACTIVIDAD RÁPIDO</Text>
        <View style={styles.chipRow}>
          {ACTIVITY_FACTORS.map((item) => {
            const active = form.activity_factor === item.value;
            return (
              <TouchableOpacity
                key={item.value}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => {
                  safeSelection();
                  setForm({ ...form, activity_factor: item.value });
                }}
              >
                <Text style={[styles.chipVal, active && { color: COLORS.neon }]}>×{item.value}</Text>
                <Text style={styles.chipLbl}>{item.label.split(' ')[0]}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={styles.bpCard}>
        <View style={styles.bpHeader}>
          <Text style={styles.inputLabel}>PRESIÓN ARTERIAL (MMHG)</Text>
          {results?.bpStatus && results.bpStatus !== '—' && (
            <Text style={[styles.bpBadge, { color: results.bpColor }]}>{results.bpStatus}</Text>
          )}
        </View>
        <View style={styles.row}>
          <CyberInput
            label="SISTÓLICA (PAS)"
            value={form.systolic_bp}
            onChange={(v) => setForm({ ...form, systolic_bp: v })}
            placeholder="120"
            keyboardType="numeric"
          />
          <CyberInput
            label="DIASTÓLICA (PAD)"
            value={form.diastolic_bp}
            onChange={(v) => setForm({ ...form, diastolic_bp: v })}
            placeholder="80"
            keyboardType="numeric"
          />
        </View>
      </View>

      {Boolean(results?.bmi || results?.tdee) && (
        <View style={styles.livePreviewCard}>
          <Text style={styles.livePreviewTitle}>VISTA RÁPIDA EN VIVO · MINSAL</Text>
          <View style={styles.liveGrid}>
            <View style={styles.liveCell}>
              <Text style={styles.liveLbl}>IMC</Text>
              <Text style={[styles.liveVal, { color: results?.bmiColor || COLORS.neon }]}>
                {results?.bmi ?? '--'}
              </Text>
              <Text style={styles.liveSub} numberOfLines={2}>
                {results?.bmiStatus || 'Ingresa peso/talla'}
              </Text>
            </View>
            <View style={styles.liveCell}>
              <Text style={styles.liveLbl}>VCT ESTIMADO</Text>
              <Text style={[styles.liveVal, { color: COLORS.orange }]}>
                {results?.tdee ? `${results.tdee}` : '--'}
              </Text>
              <Text style={styles.liveSub}>kcal / día</Text>
            </View>
            <View style={styles.liveCell}>
              <Text style={styles.liveLbl}>RIESGO CV / ICT</Text>
              <Text style={[styles.liveVal, { color: results?.cvColor || COLORS.sky }]} numberOfLines={1} adjustsFontSizeToFit>
                {results?.ict ?? '--'}
              </Text>
              <Text style={styles.liveSub} numberOfLines={2}>
                {results?.cvRisk && results.cvRisk !== '—' ? results.cvRisk : 'Sin cintura'}
              </Text>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 16 },
  row: { flexDirection: 'row', gap: 15, flexWrap: 'wrap' },
  identityCard: {
    backgroundColor: 'rgba(0, 255, 159, 0.03)',
    padding: 18,
    borderWidth: 2,
    borderColor: COLORS.dim,
    gap: 12,
    borderRadius: 8,
  },
  inputGroup: { flex: 1, marginBottom: 15, minWidth: 140 },
  inputLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: COLORS.bone,
    marginBottom: 8,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  miniBtnRow: { flexDirection: 'row', gap: 10 },
  miniBtn: {
    flex: 1,
    height: 50,
    borderWidth: 1.5,
    borderColor: COLORS.dim,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
    borderRadius: 6,
  },
  activeMiniBtn: { borderColor: COLORS.crimson, backgroundColor: 'rgba(255, 0, 60, 0.2)' },
  miniBtnText: { color: COLORS.muted, fontSize: 14, fontWeight: '900' },
  activeMiniBtnText: { color: COLORS.white },
  activityBox: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: COLORS.bg4,
    borderRadius: 8,
    padding: 14,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: COLORS.dim,
    borderRadius: 6,
    backgroundColor: '#000',
    alignItems: 'center',
    minWidth: 62,
  },
  chipActive: {
    borderColor: COLORS.neon,
    backgroundColor: 'rgba(0, 255, 159, 0.1)',
  },
  chipVal: { color: COLORS.white, fontSize: 12, fontWeight: '900' },
  chipLbl: { color: COLORS.muted, fontSize: 9, marginTop: 2 },
  bpCard: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: COLORS.bg4,
    borderRadius: 8,
    padding: 14,
  },
  bpHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  bpBadge: { fontSize: 11, fontWeight: '900', letterSpacing: 0.5 },
  livePreviewCard: {
    backgroundColor: 'rgba(0, 255, 159, 0.05)',
    borderWidth: 1.5,
    borderColor: 'rgba(0, 255, 159, 0.35)',
    borderRadius: 10,
    padding: 14,
    gap: 10,
  },
  livePreviewTitle: {
    color: COLORS.neon,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  liveGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  liveCell: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.bg4,
  },
  liveLbl: { color: COLORS.muted, fontSize: 9, fontWeight: '900', letterSpacing: 0.6 },
  liveVal: { color: COLORS.white, fontSize: 18, fontWeight: '900', marginTop: 2 },
  liveSub: { color: COLORS.bone, fontSize: 9.5, fontWeight: '700', marginTop: 2 },
});

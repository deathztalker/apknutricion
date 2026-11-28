import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/theme';
import CyberInput from '../ui/CyberInput';
import { SectionHeader } from '../ui/LayoutComponents';
import { CalculationResult, RecordFormData } from '../../types';
import { mnaStatus, vgsStatus } from '../../lib/calculations';
import { safeSelection } from '../../lib/haptics';

interface Props {
  form: Partial<RecordFormData>;
  setForm: (f: Partial<RecordFormData>) => void;
  results: CalculationResult | null;
}

export default function ClinicalTab({ form, setForm, results }: Props) {
  const mnaEval = form.mna_score !== undefined ? mnaStatus(form.mna_score) : null;
  const vgsEval = form.vgs_status ? vgsStatus(form.vgs_status) : null;
  const [mnaDraft, setMnaDraft] = useState(form.mna_score !== undefined ? String(form.mna_score) : '');

  useEffect(() => {
    const ext = form.mna_score !== undefined ? String(form.mna_score) : '';
    const parsedDraft = parseFloat(mnaDraft.replace(',', '.'));
    if (ext === '' && mnaDraft !== '' && isNaN(parsedDraft)) return;
    if (ext !== '' && parsedDraft !== form.mna_score) {
      setMnaDraft(ext);
    } else if (ext === '' && !isNaN(parsedDraft)) {
      setMnaDraft('');
    }
  }, [form.mna_score]);

  return (
    <View style={styles.section}>
      <SectionHeader title="INDICADORES HOSPITALARIOS" icon="medkit" color={COLORS.purple} />
      <Text style={styles.sectionDesc}>
        Módulos clínicos: función renal, talla estimada, sarcopenia, pérdida de peso y cribado nutricional.
      </Text>

      <View style={styles.miniCard}>
        <Text style={styles.cardTitle}>FUNCIÓN RENAL (CKD-EPI 2021 · MINSAL / KDIGO)</Text>
        <View style={styles.row}>
          <CyberInput
            label="CREATININA SÉRICA"
            value={form.creatinine}
            onChange={(v) => setForm({ ...form, creatinine: v })}
            placeholder="mg/dL"
            keyboardType="decimal-pad"
          />
          <View style={styles.displayOnly}>
            <View style={styles.infoHeader}>
              <Text style={[styles.displayLabel, { marginBottom: 0 }]}>TFG CKD-EPI / KDIGO</Text>
              <TouchableOpacity
                onPress={() =>
                  Alert.alert(
                    'REFERENCIA CLÍNICA MINSAL / KDIGO 2024',
                    'Estándar principal: ecuación CKD-EPI 2021 (mL/min/1.73m²) clasificada en estadios KDIGO (G1–G5). Cockcroft-Gault (mL/min) se muestra debajo como referencia para ajuste farmacológico.'
                  )
                }
                style={{ marginLeft: 6 }}
              >
                <Ionicons name="information-circle-outline" size={14} color={COLORS.sky} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.displayValue, { color: results?.kdigoColor || COLORS.poison }]}>
              {results?.gfr?.toFixed(1) || '--'} {results?.kdigoStage ? `(${results.kdigoStage})` : ''}
            </Text>
            {results?.gfrCockcroft != null && (
              <Text style={{ color: COLORS.muted, fontSize: 10, marginTop: 4 }}>
                Cockcroft-Gault: {results.gfrCockcroft.toFixed(1)} mL/min
              </Text>
            )}
          </View>
        </View>
      </View>

      <View style={styles.miniCard}>
        <Text style={styles.cardTitle}>ESTIMACIÓN DE TALLA (CHUMLEA)</Text>
        <View style={styles.row}>
          <CyberInput
            label="ALTURA DE RODILLA (CM)"
            value={form.knee_height_cm}
            onChange={(v) => setForm({ ...form, knee_height_cm: v })}
            placeholder="cm"
            keyboardType="decimal-pad"
          />
          <View style={styles.displayOnly}>
            <View style={styles.infoHeader}>
              <Text style={[styles.displayLabel, { marginBottom: 0 }]}>TALLA CALCULADA</Text>
              <TouchableOpacity
                onPress={() =>
                  Alert.alert(
                    'REFERENCIA CLÍNICA',
                    'Ecuación de Chumlea para estimar estatura en pacientes encamados o adultos mayores.'
                  )
                }
                style={{ marginLeft: 6 }}
              >
                <Ionicons name="information-circle-outline" size={14} color={COLORS.sky} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.displayValue, { color: COLORS.neon }]}>
              {results?.estimatedHeight?.toFixed(1) || '--'} CM
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.miniCard}>
        <Text style={styles.cardTitle}>SARCOPENIA (EWGSOP2)</Text>
        <View style={styles.row}>
          <CyberInput
            label="FUERZA AGARRE (KG)"
            value={form.grip_strength_kg}
            onChange={(v) => setForm({ ...form, grip_strength_kg: v })}
            placeholder="Ej. 26"
            keyboardType="decimal-pad"
          />
          <CyberInput
            label="CIRC. PANTORRILLA (CM)"
            value={form.calf_circumference_cm}
            onChange={(v) => setForm({ ...form, calf_circumference_cm: v })}
            placeholder="Ej. 32"
            keyboardType="decimal-pad"
          />
        </View>
        {results?.sarcopeniaRisk && (
          <View style={styles.statusBanner}>
            <Text style={styles.statusText}>{results.sarcopeniaRisk}</Text>
          </View>
        )}
      </View>

      <View style={styles.miniCard}>
        <Text style={styles.cardTitle}>PÉRDIDA DE PESO INVOLUNTARIA</Text>
        <View style={styles.row}>
          <CyberInput
            label="PESO HABITUAL (KG)"
            value={form.usual_weight_kg}
            onChange={(v) => setForm({ ...form, usual_weight_kg: v })}
            placeholder="kg"
            keyboardType="decimal-pad"
          />
          <CyberInput
            label="TIEMPO (SEMANAS)"
            value={form.weight_loss_weeks}
            onChange={(v) => setForm({ ...form, weight_loss_weeks: v })}
            placeholder="Ej. 4"
            keyboardType="numeric"
          />
        </View>
        {results?.weightLossPct != null && (
          <View style={styles.statusBanner}>
            <Text style={styles.statusText}>
              Pérdida: {results.weightLossPct}% — Riesgo {results.weightLossRisk}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.miniCard}>
        <Text style={styles.cardTitle}>CRIBADO NUTRICIONAL (MNA / VGS)</Text>
        <View style={styles.row}>
          <CyberInput
            label="PUNTAJE MNA-SF (0-14)"
            value={mnaDraft}
            onChange={(v) => {
              setMnaDraft(v);
              const normalized = v.trim().replace(',', '.');
              if (!normalized) {
                setForm({ ...form, mna_score: undefined });
                return;
              }
              const parsed = parseFloat(normalized);
              if (!isNaN(parsed) && isFinite(parsed)) {
                setForm({ ...form, mna_score: Math.max(0, Math.min(14, parsed)) });
              }
            }}
            placeholder="12"
            keyboardType="decimal-pad"
          />
          <View style={styles.vgsWrap}>
            <Text style={styles.displayLabel}>VGS (A / B / C)</Text>
            <View style={styles.vgsRow}>
              {(['A', 'B', 'C'] as const).map((g) => {
                const active = form.vgs_status === g;
                return (
                  <TouchableOpacity
                    key={g}
                    style={[styles.vgsBtn, active && styles.vgsBtnActive]}
                    onPress={() => {
                      safeSelection();
                      setForm({ ...form, vgs_status: active ? undefined : g });
                    }}
                  >
                    <Text style={[styles.vgsTxt, active && { color: COLORS.neon }]}>{g}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
        {(mnaEval || vgsEval) && (
          <View style={styles.statusBanner}>
            {mnaEval && <Text style={[styles.statusText, { color: mnaEval.color }]}>MNA: {mnaEval.status}</Text>}
            {vgsEval && <Text style={[styles.statusText, { color: vgsEval.color }]}>VGS: {vgsEval.status}</Text>}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 18 },
  sectionDesc: { color: COLORS.muted, fontSize: 12, marginBottom: 6, fontWeight: '800', letterSpacing: 0.5 },
  row: { flexDirection: 'row', gap: 15, flexWrap: 'wrap' },
  miniCard: { backgroundColor: COLORS.bg2, padding: 18, borderWidth: 1.5, borderColor: COLORS.dim, gap: 12, borderRadius: 8 },
  cardTitle: { fontSize: 13, fontWeight: '900', color: COLORS.orange, letterSpacing: 1 },
  infoHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  displayOnly: { flex: 1, minWidth: 140, justifyContent: 'center', backgroundColor: '#000', padding: 16, borderWidth: 1.5, borderColor: COLORS.purple, borderRadius: 6 },
  displayLabel: { fontSize: 10, fontWeight: '900', color: COLORS.muted, marginBottom: 6 },
  displayValue: { fontSize: 18, fontWeight: '900', color: COLORS.neon },
  statusBanner: { backgroundColor: '#000', padding: 10, borderRadius: 6, borderWidth: 1, borderColor: COLORS.bg4, gap: 4 },
  statusText: { color: COLORS.sky, fontSize: 12, fontWeight: '800' },
  vgsWrap: { flex: 1, minWidth: 140 },
  vgsRow: { flexDirection: 'row', gap: 8 },
  vgsBtn: { flex: 1, height: 48, borderWidth: 1.5, borderColor: COLORS.dim, borderRadius: 6, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' },
  vgsBtnActive: { borderColor: COLORS.neon, backgroundColor: 'rgba(0,255,159,0.12)' },
  vgsTxt: { color: COLORS.muted, fontWeight: '900', fontSize: 16 },
});

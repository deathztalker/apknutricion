import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS } from '../../constants/theme';
import CyberInput from '../ui/CyberInput';
import { SectionHeader, MacroBox, ResultBox } from '../ui/LayoutComponents';
import { CalculationResult, RecordFormData } from '../../types';
import { safeSelection } from '../../lib/haptics';

interface Props {
  form: Partial<RecordFormData>;
  setForm: (f: Partial<RecordFormData>) => void;
  results: CalculationResult | null;
}

const MACRO_PRESETS = [
  { label: 'MINSAL Balanceada', p: '15', c: '55', f: '30', color: COLORS.neon },
  { label: 'Control Peso / DM2', p: '25', c: '45', f: '30', color: COLORS.sky },
  { label: 'Deportiva', p: '25', c: '50', f: '25', color: COLORS.poison },
  { label: 'ERC Prediálisis', p: '12', c: '58', f: '30', color: COLORS.gold },
];

export default function MacrosTab({ form, setForm, results }: Props) {
  const macroSum = results?.macroSum ?? 100;
  const isSumValid = Math.abs(macroSum - 100) <= 0.5;

  return (
    <View style={styles.section}>
      <SectionHeader title="METABOLISMO Y MACRONUTRIENTES" icon="pie-chart" color={COLORS.pink} />

      <View style={styles.presetBox}>
        <View style={styles.presetHeader}>
          <Text style={styles.presetTitle}>PERFILES CLÍNICOS MINSAL</Text>
          <View style={[styles.sumBadge, { borderColor: isSumValid ? COLORS.neon : COLORS.crimson }]}>
            <Text style={[styles.sumText, { color: isSumValid ? COLORS.neon : COLORS.crimson }]}>
              {isSumValid ? '100% ✓' : `Suma: ${macroSum}% (debe sumar 100%)`}
            </Text>
          </View>
        </View>
        <View style={styles.presetRow}>
          {MACRO_PRESETS.map((preset) => {
            const active =
              form.macro_prot_pct === preset.p &&
              form.macro_cho_pct === preset.c &&
              form.macro_fat_pct === preset.f;
            return (
              <TouchableOpacity
                key={preset.label}
                style={[styles.presetBtn, active && { borderColor: preset.color, backgroundColor: `${preset.color}18` }]}
                onPress={() => {
                  safeSelection();
                  setForm({
                    ...form,
                    macro_prot_pct: preset.p,
                    macro_cho_pct: preset.c,
                    macro_fat_pct: preset.f,
                  });
                }}
              >
                <Text style={[styles.presetBtnTxt, active && { color: preset.color }]}>{preset.label}</Text>
                <Text style={styles.presetRatio}>{preset.p}/{preset.c}/{preset.f}%</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={styles.macroDashboard}>
        <View style={styles.row}>
          <CyberInput
            label="% PROTEÍNAS"
            value={form.macro_prot_pct}
            onChange={(v) => setForm({ ...form, macro_prot_pct: v })}
            placeholder="15"
            keyboardType="decimal-pad"
          />
          <CyberInput
            label="% CARBOS"
            value={form.macro_cho_pct}
            onChange={(v) => setForm({ ...form, macro_cho_pct: v })}
            placeholder="55"
            keyboardType="decimal-pad"
          />
          <CyberInput
            label="% GRASAS"
            value={form.macro_fat_pct}
            onChange={(v) => setForm({ ...form, macro_fat_pct: v })}
            placeholder="30"
            keyboardType="decimal-pad"
          />
        </View>

        {results?.macros ? (
          <View style={{ gap: 10 }}>
            <MacroBox label="PROTEÍNA" grams={results.macros.protG} gkg={results.macros.protGkg} color={COLORS.pink} />
            <MacroBox label="CARBOHIDRATOS" grams={results.macros.choG} gkg={results.macros.choGkg} color={COLORS.sky} />
            <MacroBox label="GRASAS" grams={results.macros.fatG} gkg={results.macros.fatGkg} color={COLORS.gold} />
          </View>
        ) : !isSumValid ? (
          <View style={styles.warnCard}>
            <Text style={styles.warnTxt}>Ajusta los porcentajes para que sumen exactamente 100%.</Text>
          </View>
        ) : null}

        <View style={styles.dashboardGrid}>
          <ResultBox label="GASTO ENERGÉTICO (TDEE)" value={`${results?.tdee || '--'} KCAL`} color={COLORS.orange} />
          <ResultBox label="TMB (MIFFLIN-ST JEOR)" value={`${results?.bmr || '--'} KCAL`} color={COLORS.dim} />
          <ResultBox label="REQ. HÍDRICO" value={`${results?.waterLiters?.toFixed(1) || '--'} L`} color={COLORS.sky} />
          <ResultBox
            label="IMC ACTUAL"
            value={`${results?.bmi || '--'}`}
            sub={results?.bmiStatus || ''}
            color={results?.bmiColor || COLORS.dim}
          />
          <ResultBox
            label="RIESGO CARDIOMETABÓLICO"
            value={`${results?.cvRisk || '--'}`}
            sub={`ICT: ${results?.ict || '--'}`}
            color={results?.cvColor || COLORS.dim}
          />
          <ResultBox
            label="PESO IDEAL (LORENZ)"
            value={`${results?.idealWeight?.toFixed(1) || '--'} KG`}
            color={COLORS.dim}
          />
          {results?.adjustedWeight != null && (
            <ResultBox
              label="PESO AJUSTADO (OBESIDAD)"
              value={`${results.adjustedWeight.toFixed(1)} KG`}
              sub={results.adjustedTdee ? `VCT ajustado: ${results.adjustedTdee} kcal` : undefined}
              color={COLORS.gold}
            />
          )}
          {results?.bmrCunningham != null && (
            <ResultBox
              label="TMB (CUNNINGHAM MLG)"
              value={`${results.bmrCunningham} KCAL`}
              color={COLORS.poison}
            />
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 16 },
  presetBox: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: COLORS.bg4,
    borderRadius: 8,
    padding: 14,
    gap: 10,
  },
  presetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  presetTitle: { color: COLORS.bone, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  sumBadge: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: '#000' },
  sumText: { fontSize: 10, fontWeight: '900' },
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  presetBtn: {
    backgroundColor: '#000',
    borderWidth: 1,
    borderColor: COLORS.dim,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  presetBtnTxt: { color: COLORS.white, fontSize: 11, fontWeight: '800' },
  presetRatio: { color: COLORS.muted, fontSize: 10, marginTop: 2 },
  row: { flexDirection: 'row', gap: 15, flexWrap: 'wrap' },
  macroDashboard: { flexDirection: 'column', gap: 12 },
  dashboardGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10 },
  warnCard: {
    backgroundColor: 'rgba(255,0,60,0.08)',
    borderWidth: 1,
    borderColor: COLORS.crimson,
    borderRadius: 6,
    padding: 12,
  },
  warnTxt: { color: COLORS.crimson, fontSize: 12, fontWeight: '800', textAlign: 'center' },
});

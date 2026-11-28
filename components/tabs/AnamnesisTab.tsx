import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, DIET_TYPES } from '../../constants/theme';
import CyberInput from '../ui/CyberInput';
import { SectionHeader } from '../ui/LayoutComponents';
import { RecordFormData } from '../../types';
import { safeSelection } from '../../lib/haptics';

interface Props {
  form: Partial<RecordFormData>;
  setForm: (f: Partial<RecordFormData>) => void;
}

const COMMON_PATHOLOGIES = [
  'HTA',
  'DM2',
  'Dislipidemia',
  'Resistencia a la Insulina',
  'ERC',
  'Hipotiroidismo',
  'Hígado Graso',
  'Obesidad',
  'Sarcopenia',
];

const COMMON_ALLERGIES = ['Lactosa', 'Gluten / Celíaca', 'APLV', 'Frutos Secos', 'Mariscos'];
const DIGESTION_OPTIONS = ['Normal', 'Estreñimiento', 'Diarrea', 'Reflujo / RGE', 'Distensión'];
const LIQUID_OPTIONS = ['< 1 Litro', '1 a 2 Litros', '2 a 3 Litros', '> 3 Litros'];

function parseTagList(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function AnamnesisTab({ form, setForm }: Props) {
  const [pathologiesText, setPathologiesText] = useState((form.pathologies || []).join(', '));
  const [allergiesText, setAllergiesText] = useState((form.allergies || []).join(', '));

  const externalPathKey = (form.pathologies || []).join(', ');
  const externalAllergyKey = (form.allergies || []).join(', ');

  useEffect(() => {
    if (parseTagList(pathologiesText).join(', ') !== externalPathKey) {
      setPathologiesText(externalPathKey);
    }
  }, [externalPathKey]);

  useEffect(() => {
    if (parseTagList(allergiesText).join(', ') !== externalAllergyKey) {
      setAllergiesText(externalAllergyKey);
    }
  }, [externalAllergyKey]);

  const toggleItem = (field: 'pathologies' | 'allergies', item: string, setLocal: (s: string) => void) => {
    safeSelection();
    const current = (form[field] || []).map((s) => s.trim()).filter(Boolean);
    const exists = current.some((x) => x.toLowerCase() === item.toLowerCase());
    const next = exists
      ? current.filter((x) => x.toLowerCase() !== item.toLowerCase())
      : [...current, item];
    setForm({ ...form, [field]: next });
    setLocal(next.join(', '));
  };

  return (
    <View style={styles.section}>
      <SectionHeader title="ANAMNESIS CLÍNICA" icon="medical" color={COLORS.gold} />

      <View style={styles.chipBox}>
        <Text style={styles.chipTitle}>TIPO DE DIETA</Text>
        <View style={styles.chipRow}>
          {DIET_TYPES.map((d) => {
            const active = form.diet_type === d;
            return (
              <TouchableOpacity
                key={d}
                style={[styles.chip, active && styles.chipActiveGold]}
                onPress={() => {
                  safeSelection();
                  setForm({ ...form, diet_type: d });
                }}
              >
                <Text style={[styles.chipTxt, active && { color: COLORS.gold }]}>{d}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={styles.chipBox}>
        <Text style={styles.chipTitle}>DIGESTIÓN</Text>
        <View style={styles.chipRow}>
          {DIGESTION_OPTIONS.map((d) => {
            const active = form.digestion_status === d;
            return (
              <TouchableOpacity
                key={d}
                style={[styles.chip, active && styles.chipActiveSky]}
                onPress={() => {
                  safeSelection();
                  setForm({ ...form, digestion_status: d });
                }}
              >
                <Text style={[styles.chipTxt, active && { color: COLORS.sky }]}>{d}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={styles.chipBox}>
        <Text style={styles.chipTitle}>INGESTA HÍDRICA DIARIA</Text>
        <View style={styles.chipRow}>
          {LIQUID_OPTIONS.map((l) => {
            const active = form.liquid_intake === l;
            return (
              <TouchableOpacity
                key={l}
                style={[styles.chip, active && styles.chipActiveNeon]}
                onPress={() => {
                  safeSelection();
                  setForm({ ...form, liquid_intake: l });
                }}
              >
                <Text style={[styles.chipTxt, active && { color: COLORS.neon }]}>{l}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={styles.chipBox}>
        <Text style={styles.chipTitle}>PATOLOGÍAS FRECUENTES (TOCAR PARA MARCAR)</Text>
        <View style={styles.chipRow}>
          {COMMON_PATHOLOGIES.map((p) => {
            const active = (form.pathologies || []).some((x) => x.toLowerCase() === p.toLowerCase());
            return (
              <TouchableOpacity
                key={p}
                style={[styles.chip, active && styles.chipActiveCrimson]}
                onPress={() => toggleItem('pathologies', p, setPathologiesText)}
              >
                <Text style={[styles.chipTxt, active && { color: COLORS.crimson }]}>{p}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <CyberInput
        label="PATOLOGÍAS CONFIRMADAS (SEPARAR POR COMAS)"
        value={pathologiesText}
        onChangeText={undefined}
        onChange={(v) => {
          setPathologiesText(v);
          setForm({ ...form, pathologies: parseTagList(v) });
        }}
        placeholder="Ej. HTA, DM2, Hipotiroidismo..."
        multiline
      />

      <View style={styles.chipBox}>
        <Text style={styles.chipTitle}>ALERGIAS / INTOLERANCIAS FRECUENTES</Text>
        <View style={styles.chipRow}>
          {COMMON_ALLERGIES.map((a) => {
            const active = (form.allergies || []).some((x) => x.toLowerCase() === a.toLowerCase());
            return (
              <TouchableOpacity
                key={a}
                style={[styles.chip, active && styles.chipActiveGold]}
                onPress={() => toggleItem('allergies', a, setAllergiesText)}
              >
                <Text style={[styles.chipTxt, active && { color: COLORS.gold }]}>{a}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <CyberInput
        label="ALERGIAS / INTOLERANCIAS (SEPARAR POR COMAS)"
        value={allergiesText}
        onChange={(v) => {
          setAllergiesText(v);
          setForm({ ...form, allergies: parseTagList(v) });
        }}
        placeholder="Ej. APLV, Gluten, Lactosa..."
        multiline
      />

      <CyberInput
        label="FARMACOLOGÍA Y SUPLEMENTOS"
        value={form.observations}
        onChange={(v) => setForm({ ...form, observations: v })}
        placeholder="Lista de medicamentos o suplementos actuales..."
        multiline
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 14 },
  chipBox: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: COLORS.bg4,
    borderRadius: 8,
    padding: 12,
    gap: 8,
  },
  chipTitle: { color: COLORS.bone, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: '#000',
    borderWidth: 1,
    borderColor: COLORS.dim,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  chipActiveGold: { borderColor: COLORS.gold, backgroundColor: 'rgba(245, 200, 66, 0.12)' },
  chipActiveSky: { borderColor: COLORS.sky, backgroundColor: 'rgba(0, 208, 255, 0.12)' },
  chipActiveNeon: { borderColor: COLORS.neon, backgroundColor: 'rgba(0, 255, 159, 0.12)' },
  chipActiveCrimson: { borderColor: COLORS.crimson, backgroundColor: 'rgba(255, 0, 60, 0.15)' },
  chipTxt: { color: COLORS.muted, fontSize: 11, fontWeight: '700' },
});

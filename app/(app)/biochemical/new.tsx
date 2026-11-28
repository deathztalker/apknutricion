import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { safeImpact, safeSelection, HapticStyle } from '@/lib/haptics';

import NeuralBackground from '@/components/NeuralBackground';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import CyberInput from '@/components/CyberInput';
import CyberButton from '@/components/CyberButton';
import { COLORS, SPACING, RADIUS, FONTS } from '@/constants/theme';
import { biochemicalService } from '@/lib/supabase';
import { calcHOMAIR, labStatus, LAB_RANGES } from '@/lib/calculations';
import { useAuthStore } from '@/store/authStore';

export default function BiochemicalScreen() {
  const insets = useSafeAreaInsets();
  const { patientId } = useLocalSearchParams<{ patientId: string }>();
  const { session } = useAuthStore();
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    glucosa: '',
    colesterol_total: '',
    hdl: '',
    ldl: '',
    trigliceridos: '',
    insulina: '',
    hba1c: '',
    acido_urico: '',
    tsh: '',
    vitamina_d: '',
  });

  const parseNum = (v: string): number | null => {
    const trimmed = v.trim().replace(',', '.');
    if (!trimmed) return null;
    const n = parseFloat(trimmed);
    return isNaN(n) ? null : n;
  };

  const liveGlucose = parseNum(form.glucosa);
  const liveInsulin = parseNum(form.insulina);
  const liveHoma =
    liveGlucose !== null && liveInsulin !== null && liveGlucose > 0 && liveInsulin > 0
      ? calcHOMAIR(liveGlucose, liveInsulin)
      : null;
  const liveHomaStatus = liveHoma ? labStatus(liveHoma.value, LAB_RANGES.homa_ir) : null;

  const handleSave = async () => {
    if (!patientId) {
      return Alert.alert('Error', 'Falta el ID del paciente.');
    }

    const glucose_mg = parseNum(form.glucosa);
    const insulin_u = parseNum(form.insulina);
    const hba1c = parseNum(form.hba1c);
    const total_chol = parseNum(form.colesterol_total);
    const triglycerides = parseNum(form.trigliceridos);
    const hdl = parseNum(form.hdl);
    const ldl = parseNum(form.ldl);
    const uric_acid = parseNum(form.acido_urico);
    const tsh = parseNum(form.tsh);
    const vitamin_d = parseNum(form.vitamina_d);

    if (
      glucose_mg === null &&
      insulin_u === null &&
      hba1c === null &&
      total_chol === null &&
      triglycerides === null &&
      hdl === null &&
      ldl === null &&
      uric_acid === null &&
      tsh === null &&
      vitamin_d === null
    ) {
      return Alert.alert('Datos requeridos', 'Ingresa al menos un marcador bioquímico.');
    }

    const homa_ir =
      glucose_mg !== null && insulin_u !== null && glucose_mg > 0 && insulin_u > 0
        ? Math.round(((glucose_mg * insulin_u) / 405) * 100) / 100
        : null;

    setLoading(true);
    safeImpact(HapticStyle.Heavy);

    try {
      const { error } = await biochemicalService.create({
        patient_id: patientId,
        user_id: session?.user?.id || 'local-user',
        exam_date: new Date().toISOString(),
        glucose_mg,
        insulin_u,
        homa_ir,
        hba1c,
        total_chol,
        triglycerides,
        hdl,
        ldl,
        uric_acid,
        tsh,
        vitamin_d,
      });
      if (error) throw error;
      Alert.alert('✅ Éxito', 'Bio-marcadores guardados localmente.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'No se pudieron guardar los bio-marcadores.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <NeuralBackground>
      <View style={styles.container}>
        <ScreenHeader
          title="BIOQUÍMICA"
          subtitle="INGRESO DE MARCADORES"
          icon="flask"
          accentColor={COLORS.sky}
        />

        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.subtitle}>// INGRESO DE MARCADORES BIOQUÍMICOS</Text>

            <View style={styles.row}>
              <CyberInput 
                label="GLUCOSA (mg/dL)" 
                value={form.glucosa} 
                onChangeText={(v: string) => setForm({...form, glucosa: v})} 
                placeholder="0" 
                style={{ flex: 1 }} 
                keyboardType="numeric" 
                color={COLORS.sky} 
              />
              <CyberInput 
                label="INSULINA (µUI/mL)" 
                value={form.insulina} 
                onChangeText={(v: string) => setForm({...form, insulina: v})} 
                placeholder="0" 
                style={{ flex: 1 }} 
                keyboardType="numeric" 
                color={COLORS.sky} 
              />
            </View>

            <CyberInput 
              label="HEMOGLOBINA GLICOSILADA HbA1c (%)" 
              value={form.hba1c} 
              onChangeText={(v: string) => setForm({...form, hba1c: v})} 
              placeholder="0.0" 
              keyboardType="numeric" 
              color={COLORS.sky} 
            />

            {liveHoma && (
              <View style={[styles.homaPreview, { borderColor: liveHomaStatus?.color || COLORS.sky }]}>
                <View>
                  <Text style={styles.homaLbl}>HOMA-IR CALCULADO EN VIVO</Text>
                  <Text style={[styles.homaVal, { color: liveHomaStatus?.color || COLORS.neon }]}>
                    {liveHoma.value} · {liveHomaStatus?.status || liveHoma.status}
                  </Text>
                </View>
                <Ionicons name="flask" size={22} color={liveHomaStatus?.color || COLORS.sky} />
              </View>
            )}

            <View style={styles.separator} />
            <Text style={[styles.subtitle, { color: COLORS.gold }]}>// PERFIL LIPÍDICO</Text>

            <View style={styles.row}>
              <CyberInput 
                label="COLESTEROL TOTAL" 
                value={form.colesterol_total} 
                onChangeText={(v: string) => setForm({...form, colesterol_total: v})} 
                placeholder="0" 
                style={{ flex: 1 }} 
                keyboardType="numeric" 
                color={COLORS.gold} 
              />
              <CyberInput 
                label="TRIGLICÉRIDOS" 
                value={form.trigliceridos} 
                onChangeText={(v: string) => setForm({...form, trigliceridos: v})} 
                placeholder="0" 
                style={{ flex: 1 }} 
                keyboardType="numeric" 
                color={COLORS.gold} 
              />
            </View>

            <View style={styles.row}>
              <CyberInput 
                label="HDL" 
                value={form.hdl} 
                onChangeText={(v: string) => setForm({...form, hdl: v})} 
                placeholder="0" 
                style={{ flex: 1 }} 
                keyboardType="numeric" 
                color={COLORS.gold} 
              />
              <CyberInput 
                label="LDL" 
                value={form.ldl} 
                onChangeText={(v: string) => setForm({...form, ldl: v})} 
                placeholder="0" 
                style={{ flex: 1 }} 
                keyboardType="numeric" 
                color={COLORS.gold} 
              />
            </View>

            <View style={styles.separator} />
            <Text style={[styles.subtitle, { color: COLORS.purple }]}>// TIROIDES, ÁCIDO ÚRICO &amp; MICRONUTRIENTES</Text>

            <View style={styles.row}>
              <CyberInput
                label="ÁC. ÚRICO (mg/dL)"
                value={form.acido_urico}
                onChangeText={(v: string) => setForm({ ...form, acido_urico: v })}
                placeholder="0.0"
                style={{ flex: 1 }}
                keyboardType="numeric"
                color={COLORS.purple}
              />
              <CyberInput
                label="TSH (uUI/mL)"
                value={form.tsh}
                onChangeText={(v: string) => setForm({ ...form, tsh: v })}
                placeholder="0.0"
                style={{ flex: 1 }}
                keyboardType="numeric"
                color={COLORS.purple}
              />
            </View>
            <CyberInput
              label="VITAMINA D (ng/mL)"
              value={form.vitamina_d}
              onChangeText={(v: string) => setForm({ ...form, vitamina_d: v })}
              placeholder="0.0"
              keyboardType="numeric"
              color={COLORS.purple}
            />

            <CyberButton 
              title={loading ? "SINTETIZANDO..." : "GUARDAR BIO-MARCADORES"}
              onPress={handleSave}
              color={COLORS.sky}
              style={{ marginTop: 30 }}
              icon={<Ionicons name="flask" size={24} color={COLORS.sky} />}
            />
          </View>
        </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </NeuralBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { 
    padding: 20, 
    flexDirection: 'row',
    alignItems: 'center', 
    borderBottomWidth: 1, 
    borderBottomColor: COLORS.bg4,
    backgroundColor: 'rgba(5, 5, 10, 0.9)'
  },
  headerTitle: { fontFamily: FONTS.space, fontSize: 16, color: COLORS.white, fontWeight: 'bold' },
  headerSub: { fontSize: 10, color: COLORS.dim, letterSpacing: 2 },
  backBtn: { marginRight: 15 },
  subtitle: { fontSize: 11, color: COLORS.sky, fontWeight: '900', letterSpacing: 2, marginBottom: 10, fontFamily: FONTS.space },
  scroll: { padding: 20, paddingBottom: 100 },
  card: { 
    backgroundColor: 'rgba(10,10,20,0.85)', 
    borderWidth: 1, 
    borderColor: 'rgba(0,255,255,0.3)', 
    borderRadius: RADIUS.lg, 
    padding: 20, 
    borderTopWidth: 3,
    borderTopColor: COLORS.sky,
    shadowColor: COLORS.sky,
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 8,
  },
  row: { flexDirection: 'row', gap: SPACING.md },
  separator: { height: 1, backgroundColor: COLORS.dim, marginVertical: 20 },
  homaPreview: {
    marginTop: 8,
    backgroundColor: 'rgba(0,0,0,0.65)',
    borderWidth: 1.5,
    borderRadius: 10,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  homaLbl: { color: COLORS.muted, fontSize: 9.5, fontWeight: '900', letterSpacing: 0.8 },
  homaVal: { fontSize: 15, fontWeight: '900', marginTop: 2 },
});

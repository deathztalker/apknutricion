import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { safeImpact, safeSelection, HapticStyle } from '@/lib/haptics';

import NeuralBackground from '@/components/NeuralBackground';
import CyberInput from '@/components/CyberInput';
import CyberButton from '@/components/CyberButton';
import { COLORS, SPACING, RADIUS, FONTS } from '@/constants/theme';
import { biochemicalService } from '@/lib/supabase';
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
  });

  const parseNum = (v: string): number | null => {
    const trimmed = v.trim().replace(',', '.');
    if (!trimmed) return null;
    const n = parseFloat(trimmed);
    return isNaN(n) ? null : n;
  };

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

    if (
      glucose_mg === null &&
      insulin_u === null &&
      hba1c === null &&
      total_chol === null &&
      triglycerides === null &&
      hdl === null &&
      ldl === null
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
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => { safeSelection(); router.back(); }} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color={COLORS.sky} />
          </TouchableOpacity>
          <Ionicons name="flask" size={32} color={COLORS.sky} style={{ marginRight: 10 }} />
          <View>
            <Text style={styles.headerTitle}>TERMINAL BIOQUÍMICO</Text>
            <Text style={styles.headerSub}>INGRESO DE MARCADORES</Text>
          </View>
        </View>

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
  separator: { height: 1, backgroundColor: COLORS.dim, marginVertical: 20 }
});

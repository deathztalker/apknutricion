import React, { useState, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator, TouchableOpacity, Dimensions, Platform, Alert, Modal, InteractionManager, TextInput } from 'react-native';
import { useLocalSearchParams, router, useFocusEffect } from 'expo-router';
import { COLORS, SHADOWS, FONTS, INSURANCE_OPTIONS, RADIUS } from '../../../constants/theme';
import { patientService, recordService, mealPlanService, biochemicalService, lifestyleService, computeAgeFromBirthDate } from '../../../lib/supabase';
import { Patient, ClinicalRecord, AIAnalysis, BiochemicalRecord, LifestyleRecord } from '../../../types';
import { LineChart } from 'react-native-chart-kit';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import NeuralBackground from '@/components/NeuralBackground';
import { generateClinicalReport, generateMealPlanReport } from '../../../lib/reports';
import { calculateAll, formatDate, formatChileanRUT, validateChileanRUT } from '../../../lib/calculations';
import { extractEvolutionSeries, computeSeriesDelta } from '../../../lib/evolution';
import { MEAL_SLOTS, INTA_EQUIVALENTS, EquivalentKey, computeSlotTotals } from '../../../lib/mealPresets';
import CyberButton from '../../../components/CyberButton';
import { safeImpact, safeSelection, HapticStyle } from '../../../lib/haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const SCREEN_WIDTH = Dimensions.get('window').width;

export default function PatientDossier() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [records, setRecords] = useState<ClinicalRecord[]>([]);
  const [mealPlans, setMealPlans] = useState<any[]>([]);
  const [bioRecords, setBioRecords] = useState<BiochemicalRecord[]>([]);
  const [lifestyleRecords, setLifestyleRecords] = useState<LifestyleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState<any | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<ClinicalRecord | null>(null);
  const [chartMetric, setChartMetric] = useState<'weight' | 'waist' | 'fat'>('weight');

  const [editVisible, setEditVisible] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    full_name: '',
    rut: '',
    birth_date: '',
    sex: 'M' as 'M' | 'F' | '',
    insurance: 'FONASA',
    commune: '',
    phone: '',
    notes: '',
  });

  const fetchData = useCallback(async () => {
    try {
      const [pRes, rRes, mRes, bRes, lRes] = await Promise.all([
        patientService.getById(id),
        recordService.getByPatient(id, 20),
        mealPlanService.getByPatient(id),
        biochemicalService.getByPatient(id),
        lifestyleService.getByPatient(id),
      ]);
      if (pRes.error) throw pRes.error;
      if (rRes.error) throw rRes.error;
      if (mRes.error) throw mRes.error;
      if (bRes.error) throw bRes.error;
      if (lRes.error) throw lRes.error;

      setPatient(pRes.data);
      setRecords(rRes.data || []);
      setMealPlans(mRes.data || []);
      setBioRecords(bRes.data || []);
      setLifestyleRecords(lRes.data || []);
    } catch (error) {
      console.error('Error fetching dossier:', error);
      Alert.alert("ACCESO DENEGADO", "No se pudo recuperar el expediente del núcleo.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      const task = InteractionManager.runAfterInteractions(() => {
        fetchData();
      });
      return () => task.cancel();
    }, [fetchData])
  );

  const openEditModal = () => {
    if (!patient) return;
    setEditForm({
      full_name: patient.full_name || '',
      rut: patient.rut || '',
      birth_date: patient.birth_date || '',
      sex: patient.sex || 'M',
      insurance: patient.insurance || 'FONASA',
      commune: patient.commune || '',
      phone: patient.phone || '',
      notes: patient.notes || '',
    });
    setEditVisible(true);
  };

  const handleSaveEdit = async () => {
    if (!patient?.id || !editForm.full_name.trim() || !editForm.sex) {
      Alert.alert('DATOS INCOMPLETOS', 'Nombre y Genotipo son obligatorios.');
      return;
    }

    let nextAge = patient.age;
    if (editForm.birth_date.trim()) {
      const computed = computeAgeFromBirthDate(editForm.birth_date);
      if (computed === undefined) {
        Alert.alert('FECHA INVÁLIDA', 'Usa formato YYYY-MM-DD o DD/MM/YYYY.');
        return;
      }
      nextAge = computed;
    }

    let formattedRut = editForm.rut.trim();
    if (formattedRut) {
      if (!validateChileanRUT(formattedRut)) {
        Alert.alert('RUT INVÁLIDO', 'El dígito verificador chileno (Módulo 11) no coincide.');
        return;
      }
      formattedRut = formatChileanRUT(formattedRut);
    }

    setSavingEdit(true);
    try {
      await patientService.update(patient.id, {
        full_name: editForm.full_name.trim(),
        rut: formattedRut || undefined,
        birth_date: editForm.birth_date.trim() || undefined,
        age: nextAge,
        sex: editForm.sex,
        insurance: editForm.insurance || 'FONASA',
        commune: editForm.commune.trim() || undefined,
        phone: editForm.phone.trim() || undefined,
        notes: editForm.notes.trim() || undefined,
      });
      setEditVisible(false);
      await fetchData();
      Alert.alert('ACTUALIZADO', 'Datos del sujeto guardados.');
    } catch (e: any) {
      Alert.alert('ERROR', e?.message || 'No se pudo actualizar el sujeto.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeletePatient = () => {
    if (!patient?.id) return;
    safeImpact(HapticStyle.Heavy);
    Alert.alert(
      'ELIMINAR SUJETO',
      `¿Eliminar a ${patient.full_name} y todo su historial clínico, planes y laboratorios? Esta acción no se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            await patientService.softDelete(patient.id!);
            router.replace('/(app)/dashboard');
          },
        },
      ]
    );
  };

  const handleGeneratePDF = async (targetRecord?: ClinicalRecord) => {
    const chosen = targetRecord || records[0];
    if (!patient || !chosen) return;

    try {
      const calc = calculateAll(chosen as any, patient.age, patient.sex as any);

      let ai: AIAnalysis = {
        summary: chosen.ai_analysis || 'No se registra análisis previo.',
        alerts: [],
        recommendations: [],
        nutritional_diagnosis: 'Evaluación de rutina.',
        goals: [],
        follow_up: '',
        raw_text: ''
      };

      if (chosen.ai_analysis) {
        try {
          const parsed = JSON.parse(chosen.ai_analysis);
          if (parsed && typeof parsed === 'object' && parsed.summary) {
            ai = {
              summary: parsed.summary,
              alerts: Array.isArray(parsed.alerts) ? parsed.alerts : [],
              recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
              nutritional_diagnosis: parsed.nutritional_diagnosis || 'Evaluación de rutina.',
              goals: Array.isArray(parsed.goals) ? parsed.goals : [],
              meal_plan_hints: parsed.meal_plan_hints,
              education_topics: parsed.education_topics,
              follow_up: parsed.follow_up || '',
              raw_text: parsed.raw_text || chosen.ai_analysis,
            };
          }
        } catch {
          // Keep plain-text fallback
        }
      }

      await generateClinicalReport(patient, chosen, calc, ai, records, bioRecords[0] || null);
    } catch (error) {
      console.error('PDF Error:', error);
      Alert.alert('FALLO DE EXTRACCIÓN', 'No se pudo generar el dossier PDF.');
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.crimson} />
        <Text style={styles.loadingText}>DECRIPTANDO DOSSIER...</Text>
      </View>
    );
  }

  if (!patient) {
    return (
      <NeuralBackground>
        <View style={styles.center}>
          <Ionicons name="skull-outline" size={64} color={COLORS.crimson} />
          <Text style={styles.loadingText}>SUJETO NO ENCONTRADO</Text>
          <CyberButton title="VOLVER" onPress={() => router.back()} color={COLORS.crimson} style={{ width: 200 }} />
        </View>
      </NeuralBackground>
    );
  }

  const latest = records[0];

  const validWeightRecords = records.filter(
    (r) => typeof r.weight_kg === 'number' && isFinite(r.weight_kg) && r.weight_kg > 0
  );

  const formatShortDate = (dateStr?: string) => {
    if (!dateStr) return '--';
    const d = new Date(dateStr);
    return isNaN(d.getTime()) ? '--' : d.toLocaleDateString('es-CL', { month: 'short' });
  };

  const evolutionSeries = extractEvolutionSeries(records, 6);
  const weightDelta = computeSeriesDelta(evolutionSeries.weight);
  const waistDelta = computeSeriesDelta(evolutionSeries.waist);
  const fatDelta = computeSeriesDelta(evolutionSeries.fatPercent);

  const activeSeries =
    chartMetric === 'waist'
      ? evolutionSeries.waist
      : chartMetric === 'fat'
        ? evolutionSeries.fatPercent
        : evolutionSeries.weight;

  const activeChartColor =
    chartMetric === 'waist'
      ? COLORS.sky
      : chartMetric === 'fat'
        ? COLORS.poison
        : COLORS.crimson;

  const activeChartData = {
    labels: activeSeries.length > 0 ? activeSeries.map((pt) => pt.label) : ['--'],
    datasets: [
      {
        data: activeSeries.length > 0 ? activeSeries.map((pt) => pt.value) : [0],
        color: () => activeChartColor,
        strokeWidth: 4,
      },
    ],
  };

  return (
    <NeuralBackground>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        
        {/* DOSSIER HEADER - COMPACT CLINICAL CONTRAST */}
        <View style={[styles.header, { paddingTop: Math.max(insets.top + 48, 64) }]}>
          <LinearGradient
            colors={['rgba(255, 0, 60, 0.2)', 'transparent']}
            style={StyleSheet.absoluteFill}
          />
          <TouchableOpacity 
            style={{ position: 'absolute', top: Math.max(insets.top + 8, 18), left: 16, zIndex: 10, flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 6 }} 
            onPress={() => router.back()}
          >
            <Ionicons name="chevron-back" size={22} color={COLORS.crimson} />
            <Text style={{ color: COLORS.crimson, fontWeight: 'bold', fontSize: 12, letterSpacing: 1 }}>VOLVER</Text>
          </TouchableOpacity>

          <View style={{ position: 'absolute', top: Math.max(insets.top + 6, 16), right: 16, zIndex: 10, flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              style={[styles.headerMiniBtn, { borderColor: COLORS.purple }]}
              onPress={() =>
                router.push({
                  pathname: '/(app)/ai-chat',
                  params: latest?.id ? { patientId: id, recordId: latest.id } : { patientId: id },
                })
              }
            >
              <Ionicons name="hardware-chip" size={20} color={COLORS.purple} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.headerMiniBtn} onPress={openEditModal}>
              <Ionicons name="create-outline" size={20} color={COLORS.sky} />
            </TouchableOpacity>
            <TouchableOpacity style={[styles.headerMiniBtn, { borderColor: COLORS.crimson }]} onPress={handleDeletePatient}>
              <Ionicons name="trash-outline" size={20} color={COLORS.crimson} />
            </TouchableOpacity>
          </View>

          <View style={styles.avatarWrapper}>
            <View style={styles.avatar}>
              <Text style={styles.avatarLetter}>{(patient?.full_name?.[0] || '?').toUpperCase()}</Text>
            </View>
            <View style={[styles.skullBadge, SHADOWS.crimson]}>
              <Ionicons name="skull" size={14} color={COLORS.white} />
            </View>
          </View>
          
          <Text style={styles.subjectName} adjustsFontSizeToFit numberOfLines={2}>
            {(patient?.full_name || 'SUJETO').toUpperCase()}
          </Text>
          <View style={styles.idContainer}>
            <Text style={styles.idText}>MEOW CLUB 🐱 · {patient?.rut ? `RUT ${patient.rut}` : `ID ${id?.toUpperCase()}`}</Text>
          </View>

          <View style={styles.tagRow}>
            <DossierTag label={patient?.insurance || 'FONASA'} icon="shield-checkmark" color={COLORS.sky} />
            <DossierTag label={patient?.sex === 'M' ? 'MASCULINO (XY)' : 'FEMENINO (XX)'} icon="male-female" color={COLORS.pink} />
            <DossierTag label={`${patient?.age ?? '--'} AÑOS`} icon="calendar" color={COLORS.poison} />
          </View>
        </View>

        <View style={styles.content}>
          
          {/* PRIMARY DIAGNOSTIC HUD */}
          <View style={styles.consoleRow}>
            <ConsoleCard 
              label="IMC SISTEMA" 
              value={latest?.bmi || '--'} 
              status={latest?.bmi_status?.toUpperCase() || 'SIN ESCANEO'} 
              color={COLORS.crimson}
            />
            <ConsoleCard 
              label="MASA GRASA" 
              value={`${latest?.fat_percent || '--'}%`} 
              status={`${latest?.fat_mass_kg || '--'} KG`} 
              color={COLORS.poison}
            />
          </View>

          {/* EVOLUTION TELEMETRY */}
          <View style={styles.panel}>
            <View style={styles.panelHeader}>
              <Ionicons name="pulse" size={20} color={activeChartColor} />
              <Text style={styles.panelTitle}>EVOLUCIÓN COMPARATIVA</Text>
            </View>

            <View style={styles.metricToggleRow}>
              {[
                { key: 'weight' as const, label: 'PESO (KG)', color: COLORS.crimson },
                { key: 'waist' as const, label: 'CINTURA (CM)', color: COLORS.sky },
                { key: 'fat' as const, label: '% GRASA', color: COLORS.poison },
              ].map((m) => {
                const isActive = chartMetric === m.key;
                return (
                  <TouchableOpacity
                    key={m.key}
                    style={[styles.metricBtn, isActive && { borderColor: m.color, backgroundColor: `${m.color}18` }]}
                    onPress={() => {
                      safeSelection();
                      setChartMetric(m.key);
                    }}
                  >
                    <Text style={[styles.metricBtnTxt, isActive && { color: m.color }]} numberOfLines={1} adjustsFontSizeToFit>
                      {m.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.deltaStrip}>
              <View style={styles.deltaChip}>
                <Text style={styles.deltaLbl}>PESO</Text>
                <Text style={[styles.deltaVal, { color: COLORS.crimson }]}>
                  {weightDelta ? `${weightDelta.latest} kg (${weightDelta.delta > 0 ? '+' : ''}${weightDelta.delta})` : latest?.weight_kg ? `${latest.weight_kg} kg` : '--'}
                </Text>
              </View>
              <View style={styles.deltaChip}>
                <Text style={styles.deltaLbl}>CINTURA</Text>
                <Text style={[styles.deltaVal, { color: COLORS.sky }]}>
                  {waistDelta ? `${waistDelta.latest} cm (${waistDelta.delta > 0 ? '+' : ''}${waistDelta.delta})` : latest?.waist_cm ? `${latest.waist_cm} cm` : '--'}
                </Text>
              </View>
              <View style={styles.deltaChip}>
                <Text style={styles.deltaLbl}>% GRASA</Text>
                <Text style={[styles.deltaVal, { color: COLORS.poison }]}>
                  {fatDelta ? `${fatDelta.latest}% (${fatDelta.delta > 0 ? '+' : ''}${fatDelta.delta})` : latest?.fat_percent != null ? `${latest.fat_percent}%` : '--'}
                </Text>
              </View>
            </View>

            {activeSeries.length > 1 ? (
              <LineChart
                data={activeChartData}
                width={SCREEN_WIDTH - 64}
                height={200}
                chartConfig={{
                  ...chartConfig,
                  color: () => activeChartColor,
                }}
                bezier
                style={styles.chart}
                withInnerLines={true}
                segments={4}
              />
            ) : (
              <View style={styles.noData}>
                <Ionicons name="alert-circle" size={40} color={COLORS.muted} />
                <Text style={styles.noDataText}>MÍNIMO 2 CONTROLES PARA GRAFICAR ESTA CURVA</Text>
              </View>
            )}
          </View>

          {/* HUD ACTION GRID */}
          <View style={styles.actionGrid}>
            <CyberButton 
              title="NUEVO ESCANEO"
              icon={<Ionicons name="scan" size={20} color={COLORS.crimson} />}
              color={COLORS.crimson}
              onPress={() => router.push({ pathname: '/(app)/calculator', params: { patientId: id } })}
              style={styles.actionGridItem}
            />
            <CyberButton 
              title="PLAN DIETÉTICO"
              icon={<Ionicons name="restaurant" size={20} color={COLORS.pink} />}
              color={COLORS.pink}
              onPress={() => {
                const kcalTarget = latest?.tdee_kcal || 2000;
                router.push({
                  pathname: '/(app)/meal-plan/new',
                  params: { 
                    patientId: id,
                    kcal: Math.round(kcalTarget),
                    prot: Math.round((kcalTarget * (latest?.macro_prot_pct || 15)) / 100 / 4),
                    cho: Math.round((kcalTarget * (latest?.macro_cho_pct || 55)) / 100 / 4),
                    fat: Math.round((kcalTarget * (latest?.macro_fat_pct || 30)) / 100 / 9),
                  }
                });
              }}
              style={styles.actionGridItem}
            />
            <CyberButton 
              title="BIOQUÍMICA"
              icon={<Ionicons name="flask" size={20} color={COLORS.sky} />}
              color={COLORS.sky}
              onPress={() => router.push({ pathname: '/(app)/biochemical/new' as any, params: { patientId: id } })}
              style={styles.actionGridItem}
            />
            <CyberButton 
              title="HÁBITOS"
              icon={<Ionicons name="body" size={20} color={COLORS.gold} />}
              color={COLORS.gold}
              onPress={() => router.push({ pathname: '/(app)/lifestyle/new' as any, params: { patientId: id } })}
              style={styles.actionGridItem}
            />
            
            {records.length > 0 && (
              <CyberButton 
                title="GENERAR DOSSIER PDF"
                icon={<Ionicons name="document-text" size={22} color={COLORS.neon} />}
                color={COLORS.neon}
                onPress={() => handleGeneratePDF()}
                style={styles.actionFullItem}
              />
            )}
          </View>

          {/* MEAL PLANS SECTION */}
          <View style={styles.panel}>
            <View style={styles.panelHeader}>
              <Ionicons name="restaurant" size={20} color={COLORS.pink} />
              <Text style={[styles.panelTitle, { color: COLORS.pink }]}>PROTOCOLOS DIETÉTICOS ACTIVOS</Text>
            </View>
            {mealPlans.length > 0 ? (
              <View style={{ gap: 15 }}>
                {mealPlans.map((plan) => (
                  <View key={plan.id} style={styles.planItem}>
                    <TouchableOpacity style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }} onPress={() => setSelectedPlan(plan)}>
                      <View style={styles.planInfo}>
                        <Text style={styles.planTitle}>{plan.title?.toUpperCase() || 'PLAN SIN TÍTULO'}</Text>
                        <Text style={styles.planDate}>{formatDate(plan.created_at)}</Text>
                      </View>
                      <View style={styles.planStats}>
                        <Text style={styles.planKcal}>{plan.total_kcal || plan.kcal_target} KCAL</Text>
                        <Ionicons name="chevron-forward" size={20} color={COLORS.pink} />
                      </View>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{ marginLeft: 10, padding: 4 }}
                      onPress={() =>
                        Alert.alert('ELIMINAR PLAN', '¿Eliminar este protocolo dietético?', [
                          { text: 'Cancelar', style: 'cancel' },
                          {
                            text: 'Eliminar',
                            style: 'destructive',
                            onPress: async () => {
                              await mealPlanService.delete(plan.id);
                              fetchData();
                            },
                          },
                        ])
                      }
                    >
                      <Ionicons name="trash-outline" size={18} color={COLORS.crimson} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            ) : (
              <View style={styles.noData}>
                <Ionicons name="nutrition" size={50} color={COLORS.dim} />
                <Text style={styles.noDataText}>SIN PLANES ASIGNADOS</Text>
              </View>
            )}
          </View>

          {/* BIOCHEMICAL SECTION */}
          <View style={styles.panel}>
            <View style={[styles.panelHeader, { justifyContent: 'space-between' }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 15 }}>
                <Ionicons name="flask" size={20} color={COLORS.sky} />
                <Text style={[styles.panelTitle, { color: COLORS.sky }]}>BIOQUÍMICA RECIENTE</Text>
              </View>
              <TouchableOpacity onPress={() => router.push(`/(app)/patient/${id}/labs`)}>
                <Text style={{ color: COLORS.sky, fontSize: 11, fontWeight: '900', letterSpacing: 1 }}>HISTORIAL LAB &gt;</Text>
              </TouchableOpacity>
            </View>
            {bioRecords.length > 0 ? (
              <View style={{ gap: 12 }}>
                {bioRecords.slice(0, 3).map((bio) => (
                  <View key={bio.id} style={[styles.planItem, { borderLeftColor: COLORS.sky }]}>
                    <View style={styles.planInfo}>
                      <Text style={styles.planTitle}>
                        {formatDate(bio.exam_date)}
                      </Text>
                      <Text style={styles.planDate}>
                        {[
                          bio.glucose_mg != null ? `Glu ${bio.glucose_mg} mg/dL` : null,
                          bio.hba1c != null ? `HbA1c ${bio.hba1c}%` : null,
                          bio.total_chol != null ? `CT ${bio.total_chol}` : null,
                          bio.triglycerides != null ? `TG ${bio.triglycerides}` : null,
                          bio.homa_ir != null ? `HOMA ${bio.homa_ir}` : null,
                        ].filter(Boolean).join(' · ') || 'Marcadores registrados'}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={{ marginLeft: 10, padding: 4 }}
                      onPress={() =>
                        Alert.alert('ELIMINAR BIOQUÍMICA', '¿Eliminar este registro bioquímico?', [
                          { text: 'Cancelar', style: 'cancel' },
                          {
                            text: 'Eliminar',
                            style: 'destructive',
                            onPress: async () => {
                              if (bio.id) await biochemicalService.delete(bio.id);
                              fetchData();
                            },
                          },
                        ])
                      }
                    >
                      <Ionicons name="trash-outline" size={18} color={COLORS.crimson} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            ) : (
              <View style={styles.noData}>
                <Ionicons name="flask-outline" size={50} color={COLORS.dim} />
                <Text style={styles.noDataText}>SIN REGISTROS BIOQUÍMICOS</Text>
              </View>
            )}
          </View>

          {/* LIFESTYLE SECTION */}
          <View style={styles.panel}>
            <View style={styles.panelHeader}>
              <Ionicons name="body" size={20} color={COLORS.gold} />
              <Text style={[styles.panelTitle, { color: COLORS.gold }]}>RUTINA VITAL (LIFESTYLE)</Text>
            </View>
            {lifestyleRecords.length > 0 ? (
              <View style={{ gap: 12 }}>
                {lifestyleRecords.slice(0, 3).map((life) => (
                  <View key={life.id} style={[styles.planItem, { borderLeftColor: COLORS.gold }]}>
                    <View style={styles.planInfo}>
                      <Text style={styles.planTitle}>
                        {life.training_type || 'RUTINA'} · SUEÑO {life.sleep_quality || '--'}
                      </Text>
                      <Text style={styles.planDate}>
                        {[
                          formatDate(life.recorded_at),
                          life.sleep_hours != null ? `${life.sleep_hours}h sueño` : null,
                          life.stress_level != null ? `Estrés ${life.stress_level}/10` : null,
                          life.daily_steps != null ? `${life.daily_steps} pasos` : null,
                        ].filter(Boolean).join(' · ')}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={{ marginLeft: 10, padding: 4 }}
                      onPress={() =>
                        Alert.alert('ELIMINAR HÁBITO', '¿Eliminar este registro de lifestyle?', [
                          { text: 'Cancelar', style: 'cancel' },
                          {
                            text: 'Eliminar',
                            style: 'destructive',
                            onPress: async () => {
                              if (life.id) await lifestyleService.delete(life.id);
                              fetchData();
                            },
                          },
                        ])
                      }
                    >
                      <Ionicons name="trash-outline" size={18} color={COLORS.crimson} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            ) : (
              <View style={styles.noData}>
                <Ionicons name="walk-outline" size={50} color={COLORS.dim} />
                <Text style={styles.noDataText}>SIN REGISTROS DE LIFESTYLE</Text>
              </View>
            )}
          </View>

          {/* TRANSMISSION HISTORY LOG */}
          <View style={styles.historySection}>
            <Text style={styles.sectionHeader}>LOG CRONOLÓGICO DE TRANSMISIONES</Text>
            <View style={styles.historyList}>
              {records.map((r, i) => (
                <TouchableOpacity key={r.id} style={styles.historyItem} onPress={() => { safeSelection(); setSelectedRecord(r); }}>
                  <View style={styles.historyGlow} />
                  <View style={styles.historyHeader}>
                    <Text style={styles.historyDate}>{formatDate(r.record_date).toUpperCase()}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <View style={[styles.statusDot, { backgroundColor: i === 0 ? COLORS.crimson : COLORS.dim }]} />
                      <TouchableOpacity
                        onPress={(e) => {
                          e.stopPropagation?.();
                          Alert.alert('ELIMINAR FICHA', '¿Eliminar esta ficha clínica del historial?', [
                            { text: 'Cancelar', style: 'cancel' },
                            {
                              text: 'Eliminar',
                              style: 'destructive',
                              onPress: async () => {
                                if (r.id) await recordService.delete(r.id);
                                fetchData();
                              },
                            },
                          ]);
                        }}
                      >
                        <Ionicons name="trash-outline" size={16} color={COLORS.crimson} />
                      </TouchableOpacity>
                    </View>
                  </View>
                  <View style={styles.historyInfo}>
                    <Text style={styles.historySummary}>IMC: {r.bmi ?? '--'} // {r.bmi_status?.toUpperCase() || 'SIN ESTADO'}</Text>
                    <Text style={styles.historySub}>
                      PESO: {r.weight_kg ?? '--'} KG · VCT: {r.tdee_kcal ?? '--'} KCAL (Tocar para ver)
                    </Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>

        </View>

        {/* MODAL PARA DETALLE DEL PLAN */}
        <Modal
          visible={!!selectedPlan}
          transparent
          animationType="fade"
          onRequestClose={() => setSelectedPlan(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>DETALLE DEL PROTOCOLO</Text>
                <TouchableOpacity onPress={() => setSelectedPlan(null)}>
                  <Ionicons name="close" size={28} color={COLORS.white} />
                </TouchableOpacity>
              </View>
              
              {selectedPlan && (
                <ScrollView style={{ padding: 20 }}>
                  <Text style={styles.detailLabel}>PLAN: {selectedPlan.title?.toUpperCase()}</Text>
                  <View style={styles.detailStats}>
                    <DetailStat label="KCAL" val={selectedPlan.total_kcal || selectedPlan.kcal_target} color={COLORS.neon} />
                    <DetailStat label="PROT" val={`${selectedPlan.prot_g || selectedPlan.protein_target}g`} color={COLORS.pink} />
                    <DetailStat label="CHO" val={`${selectedPlan.cho_g || selectedPlan.cho_target}g`} color={COLORS.sky} />
                    <DetailStat label="FAT" val={`${selectedPlan.fat_g || selectedPlan.fat_target}g`} color={COLORS.gold} />
                  </View>

                  <Text style={[styles.detailLabel, { marginTop: 25 }]}>DISTRIBUCIÓN DE PORCIONES:</Text>
                  <View style={styles.portionsGrid}>
                    {selectedPlan.portions && Object.entries(selectedPlan.portions).map(([k, v]: any) => (
                      v > 0 && (
                        <View key={k} style={styles.portionRow}>
                          <Text style={styles.portionName}>{k.replace(/_/g, ' ').toUpperCase()}</Text>
                          <Text style={styles.portionVal}>{v}</Text>
                        </View>
                      )
                    ))}
                  </View>

                  {selectedPlan.meal_schedule &&
                    MEAL_SLOTS.some((s) =>
                      Object.values(selectedPlan.meal_schedule?.[s.key] || {}).some((q: any) => Number(q) > 0)
                    ) && (
                      <View style={{ marginTop: 22 }}>
                        <Text style={styles.detailLabel}>TIEMPOS DE COMIDA:</Text>
                        <View style={{ gap: 8 }}>
                          {MEAL_SLOTS.map((slot) => {
                            const slotMap = selectedPlan.meal_schedule?.[slot.key] || {};
                            const entries = Object.entries(slotMap).filter(([, q]) => Number(q) > 0);
                            if (entries.length === 0) return null;
                            const slotKcal = Math.round(computeSlotTotals(slotMap).kcal);
                            return (
                              <View key={slot.key} style={styles.slotModalCard}>
                                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                                  <Text style={styles.slotModalTitle}>{slot.label} ({slot.time})</Text>
                                  <Text style={styles.slotModalKcal}>{slotKcal} kcal</Text>
                                </View>
                                <Text style={styles.slotModalItems}>
                                  {entries
                                    .map(([k, q]) => `${INTA_EQUIVALENTS[k as EquivalentKey]?.nombre || k}: ${q}`)
                                    .join(' · ')}
                                </Text>
                              </View>
                            );
                          })}
                        </View>
                      </View>
                    )}

                  <TouchableOpacity
                    style={[styles.saveEditBtn, { backgroundColor: COLORS.pink, marginTop: 24 }]}
                    onPress={async () => {
                      try {
                        await generateMealPlanReport(patient, selectedPlan);
                      } catch (e: any) {
                        Alert.alert('ERROR PDF', e?.message || 'No se pudo exportar el plan alimentario.');
                      }
                    }}
                  >
                    <Text style={styles.saveEditTxt}>EXPORTAR PLAN EN PDF</Text>
                  </TouchableOpacity>
                </ScrollView>
              )}
            </View>
          </View>
        </Modal>

        {/* MODAL PARA DETALLE DE FICHA CLÍNICA */}
        <Modal
          visible={!!selectedRecord}
          transparent
          animationType="fade"
          onRequestClose={() => setSelectedRecord(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { borderColor: COLORS.neon }]}>
              <View style={[styles.modalHeader, { borderBottomColor: COLORS.neon }]}>
                <Text style={styles.modalTitle}>DETALLE DE EVALUACIÓN</Text>
                <TouchableOpacity onPress={() => setSelectedRecord(null)}>
                  <Ionicons name="close" size={28} color={COLORS.white} />
                </TouchableOpacity>
              </View>
              {selectedRecord && (
                <ScrollView style={{ padding: 20 }}>
                  <Text style={[styles.detailLabel, { color: COLORS.neon }]}>
                    FECHA: {formatDate(selectedRecord.record_date).toUpperCase()}
                  </Text>
                  <View style={styles.detailStats}>
                    <DetailStat label="PESO" val={`${selectedRecord.weight_kg ?? '--'}kg`} color={COLORS.white} />
                    <DetailStat label="IMC" val={selectedRecord.bmi ?? '--'} color={COLORS.crimson} />
                    <DetailStat label="% GRASA" val={`${selectedRecord.fat_percent ?? '--'}%`} color={COLORS.pink} />
                    <DetailStat label="VCT" val={selectedRecord.tdee_kcal ?? '--'} color={COLORS.neon} />
                  </View>

                  <View style={[styles.portionsGrid, { marginTop: 18 }]}>
                    <View style={styles.portionRow}>
                      <Text style={styles.portionName}>ESTADO IMC</Text>
                      <Text style={styles.portionVal}>{selectedRecord.bmi_status || '--'}</Text>
                    </View>
                    <View style={styles.portionRow}>
                      <Text style={styles.portionName}>CINTURA / RIESGO CV</Text>
                      <Text style={styles.portionVal}>{selectedRecord.waist_cm ? `${selectedRecord.waist_cm} cm` : '--'} ({selectedRecord.cv_risk || '--'})</Text>
                    </View>
                    <View style={styles.portionRow}>
                      <Text style={styles.portionName}>PRESIÓN ARTERIAL</Text>
                      <Text style={styles.portionVal}>{selectedRecord.systolic_bp || '--'}/{selectedRecord.diastolic_bp || '--'} mmHg</Text>
                    </View>
                    <View style={styles.portionRow}>
                      <Text style={styles.portionName}>TFG / KDIGO</Text>
                      <Text style={styles.portionVal}>{selectedRecord.gfr ?? '--'} ({selectedRecord.kdigo_stage || '--'})</Text>
                    </View>
                    {selectedRecord.pathologies?.length ? (
                      <View style={styles.portionRow}>
                        <Text style={styles.portionName}>PATOLOGÍAS</Text>
                        <Text style={[styles.portionVal, { maxWidth: '60%', textAlign: 'right' }]}>{selectedRecord.pathologies.join(', ')}</Text>
                      </View>
                    ) : null}
                    {selectedRecord.professional_indications ? (
                      <View style={{ marginTop: 12 }}>
                        <Text style={styles.detailLabel}>INDICACIONES:</Text>
                        <Text style={{ color: COLORS.bone, fontSize: 12, lineHeight: 18 }}>{selectedRecord.professional_indications}</Text>
                      </View>
                    ) : null}
                  </View>

                  <TouchableOpacity
                    style={[styles.saveEditBtn, { backgroundColor: COLORS.neon, marginTop: 22 }]}
                    onPress={() => handleGeneratePDF(selectedRecord)}
                  >
                    <Text style={styles.saveEditTxt}>GENERAR PDF DE ESTA FICHA</Text>
                  </TouchableOpacity>
                </ScrollView>
              )}
            </View>
          </View>
        </Modal>

        {/* MODAL PARA EDITAR SUJETO */}
        <Modal
          visible={editVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setEditVisible(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={[styles.modalContent, { borderColor: COLORS.sky }]}>
              <View style={[styles.modalHeader, { borderBottomColor: COLORS.sky }]}>
                <Text style={styles.modalTitle}>EDITAR SUJETO</Text>
                <TouchableOpacity onPress={() => setEditVisible(false)}>
                  <Ionicons name="close" size={26} color={COLORS.white} />
                </TouchableOpacity>
              </View>
              <ScrollView style={{ padding: 18 }}>
                <Text style={styles.editLbl}>NOMBRE COMPLETO</Text>
                <TextInput style={styles.editInput} value={editForm.full_name} onChangeText={(v) => setEditForm({ ...editForm, full_name: v })} placeholderTextColor={COLORS.dim} />

                <Text style={styles.editLbl}>RUT CHILENO (OPCIONAL)</Text>
                <TextInput style={styles.editInput} value={editForm.rut} onChangeText={(v) => setEditForm({ ...editForm, rut: v })} placeholder="12.345.678-9" placeholderTextColor={COLORS.dim} />

                <Text style={styles.editLbl}>FECHA NACIMIENTO</Text>
                <TextInput style={styles.editInput} value={editForm.birth_date} onChangeText={(v) => setEditForm({ ...editForm, birth_date: v })} placeholder="YYYY-MM-DD" placeholderTextColor={COLORS.dim} />

                <Text style={styles.editLbl}>GENOTIPO</Text>
                <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
                  {(['M', 'F'] as const).map((s) => (
                    <TouchableOpacity
                      key={s}
                      style={[styles.editChip, editForm.sex === s && { borderColor: COLORS.purple, backgroundColor: 'rgba(157,0,255,0.2)' }]}
                      onPress={() => { safeSelection(); setEditForm({ ...editForm, sex: s }); }}
                    >
                      <Text style={{ color: COLORS.white, fontWeight: '900' }}>{s === 'M' ? 'XY' : 'XX'}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={styles.editLbl}>PREVISIÓN</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
                  {INSURANCE_OPTIONS.map((opt) => (
                    <TouchableOpacity
                      key={opt}
                      style={[styles.editChip, editForm.insurance === opt && { borderColor: COLORS.neon, backgroundColor: 'rgba(0,255,159,0.12)' }]}
                      onPress={() => { safeSelection(); setEditForm({ ...editForm, insurance: opt }); }}
                    >
                      <Text style={{ color: editForm.insurance === opt ? COLORS.neon : COLORS.muted, fontSize: 11, fontWeight: '800' }}>{opt}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={styles.editLbl}>COMUNA</Text>
                <TextInput style={styles.editInput} value={editForm.commune} onChangeText={(v) => setEditForm({ ...editForm, commune: v })} placeholderTextColor={COLORS.dim} />

                <Text style={styles.editLbl}>TELÉFONO</Text>
                <TextInput style={styles.editInput} value={editForm.phone} onChangeText={(v) => setEditForm({ ...editForm, phone: v })} placeholderTextColor={COLORS.dim} />

                <Text style={styles.editLbl}>NOTAS</Text>
                <TextInput style={[styles.editInput, { minHeight: 70, textAlignVertical: 'top' }]} multiline value={editForm.notes} onChangeText={(v) => setEditForm({ ...editForm, notes: v })} placeholderTextColor={COLORS.dim} />

                <TouchableOpacity style={styles.saveEditBtn} onPress={handleSaveEdit} disabled={savingEdit}>
                  <Text style={styles.saveEditTxt}>{savingEdit ? 'GUARDANDO...' : 'GUARDAR CAMBIOS'}</Text>
                </TouchableOpacity>
              </ScrollView>
            </View>
          </View>
        </Modal>

      </ScrollView>
    </NeuralBackground>
  );
}

function DetailStat({ label, val, color }: any) {
  return (
    <View style={styles.detailBox}>
      <Text style={styles.detailBoxLabel}>{label}</Text>
      <Text style={[styles.detailBoxVal, { color }]}>{val}</Text>
    </View>
  );
}

function DossierTag({ label, icon, color }: any) {
  return (
    <View style={[styles.dTag, { borderColor: color }]}>
      <Ionicons name={icon} size={16} color={color} />
      <Text style={[styles.dTagText, { color }]}>{label?.toUpperCase()}</Text>
    </View>
  );
}

function ConsoleCard({ label, value, status, color }: any) {
  return (
    <View style={[styles.consoleCard, { borderLeftColor: color }]}>
      <Text style={styles.consoleLabel}>{label}</Text>
      <Text style={[styles.consoleValue, { color }]}>{value}</Text>
      <Text style={styles.consoleStatus}>{status}</Text>
    </View>
  );
}

const chartConfig = {
  backgroundColor: '#0a0a0d',
  backgroundGradientFrom: '#0a0a0d',
  backgroundGradientTo: '#1a1a24',
  decimalPlaces: 1,
  color: (opacity = 1) => `rgba(255, 0, 60, ${opacity})`,
  labelColor: (opacity = 1) => `rgba(255, 255, 255, ${opacity * 0.9})`,
  style: { borderRadius: 0 },
  propsForDots: { r: "6", strokeWidth: "3", stroke: COLORS.bg },
  propsForBackgroundLines: { stroke: '#333', strokeDasharray: "" }
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.bg, gap: 30 },
  loadingText: { color: COLORS.orange, fontSize: 18, fontWeight: '900', letterSpacing: 5, fontFamily: FONTS.horror },
  header: { 
    paddingHorizontal: 20,
    paddingBottom: 20,
    alignItems: 'center', 
    backgroundColor: 'rgba(5,5,10,0.96)', 
    borderBottomWidth: 2, 
    borderBottomColor: COLORS.purple,
    shadowColor: COLORS.purple,
    shadowOpacity: 0.3,
    shadowRadius: 14
  },
  avatarWrapper: { position: 'relative', marginBottom: 14 },
  avatar: { 
    width: 76, 
    height: 76, 
    borderRadius: 16, 
    backgroundColor: '#000', 
    justifyContent: 'center', 
    alignItems: 'center', 
    borderWidth: 2, 
    borderColor: COLORS.neon, 
    shadowColor: COLORS.neon,
    shadowOpacity: 0.4,
    shadowRadius: 10
  },
  avatarLetter: { fontSize: 40, fontFamily: FONTS.horror, color: COLORS.neon },
  skullBadge: { 
    position: 'absolute', 
    bottom: -6, 
    right: -6, 
    width: 28, 
    height: 28, 
    borderRadius: 14, 
    backgroundColor: COLORS.crimson, 
    justifyContent: 'center', 
    alignItems: 'center', 
    shadowColor: COLORS.crimson,
    shadowOpacity: 0.6,
    shadowRadius: 8,
    elevation: 6
  },
  subjectName: { 
    fontSize: 28, 
    fontFamily: FONTS.horror, 
    color: COLORS.white, 
    textAlign: 'center', 
    letterSpacing: 2, 
    textShadowColor: COLORS.purple, 
    textShadowRadius: 10 
  },
  idContainer: { 
    backgroundColor: 'rgba(157,0,255,0.08)', 
    paddingHorizontal: 14, 
    paddingVertical: 5, 
    marginTop: 8, 
    borderRadius: 6,
    borderWidth: 1, 
    borderColor: COLORS.purple 
  },
  idText: { color: COLORS.bone, fontSize: 10, fontWeight: '900', letterSpacing: 1.5 },
  tagRow: { flexDirection: 'row', gap: 8, marginTop: 14, flexWrap: 'wrap', justifyContent: 'center' },
  dTag: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    gap: 6, 
    paddingHorizontal: 10, 
    paddingVertical: 6, 
    borderWidth: 1.5, 
    borderRadius: 8,
    backgroundColor: '#000' 
  },
  dTagText: { fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  content: { padding: 16, gap: 20 },
  consoleRow: { flexDirection: 'row', gap: 12 },
  consoleCard: { 
    flex: 1, 
    backgroundColor: COLORS.bg2, 
    padding: 16, 
    borderLeftWidth: 5, 
    borderWidth: 1.5, 
    borderRadius: 8,
    borderColor: COLORS.dim,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 8
  },
  consoleLabel: { fontSize: 10, fontWeight: '900', color: COLORS.muted, marginBottom: 6, letterSpacing: 1.5, textTransform: 'uppercase' },
  consoleValue: { fontSize: 26, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace', color: COLORS.white },
  consoleStatus: { fontSize: 11, color: COLORS.bone, fontWeight: '900', marginTop: 6, textTransform: 'uppercase' },
  panel: { 
    backgroundColor: 'rgba(10,10,15,0.7)', 
    padding: 16, 
    borderWidth: 1.5, 
    borderColor: COLORS.purple, 
    borderRadius: 8,
    shadowColor: COLORS.purple,
    shadowOpacity: 0.3,
    shadowRadius: 12
  },
  panelHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  panelTitle: { fontSize: 15, fontWeight: '900', color: COLORS.orange, letterSpacing: 2, fontFamily: FONTS.horror },
  chart: { marginVertical: 10, borderRadius: 0 },
  noData: { 
    height: 120, 
    justifyContent: 'center', 
    alignItems: 'center', 
    borderStyle: 'dashed', 
    borderWidth: 2, 
    borderColor: COLORS.dim, 
    gap: 12 
  },
  noDataText: { color: COLORS.muted, fontSize: 12, fontWeight: '900', letterSpacing: 1.5 },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  actionGridItem: { flexBasis: '48%', flexGrow: 1, minWidth: 145 },
  actionFullItem: { width: '100%', marginTop: 4 },
  historySection: { gap: 25, marginBottom: 80 },
  sectionHeader: { 
    fontSize: 18, 
    fontWeight: '900', 
    color: COLORS.white, 
    letterSpacing: 3, 
    borderBottomWidth: 3, 
    borderBottomColor: COLORS.purple, 
    paddingBottom: 15,
    fontFamily: FONTS.horror
  },
  historyList: { gap: 15 },
  historyItem: { backgroundColor: 'rgba(10,10,15,0.7)', borderWidth: 1, borderColor: COLORS.dim, borderRadius: 8, padding: 15, position: 'relative', overflow: 'hidden' },
  historyGlow: { position: 'absolute', top: 0, left: 0, bottom: 0, width: 4, backgroundColor: COLORS.dim },
  historyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  historyDate: { color: COLORS.purple, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  historyInfo: { paddingRight: 30 },
  historySummary: { color: COLORS.white, fontSize: 13, fontWeight: 'bold', fontFamily: FONTS.space, letterSpacing: 1 },
  historySub: { color: COLORS.dim, fontSize: 11, fontWeight: '900', marginTop: 4 },

  // Estilos para Planes Dietéticos
  planItem: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    backgroundColor: '#000', 
    padding: 20, 
    borderWidth: 1, 
    borderColor: COLORS.dim,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.pink
  },
  planInfo: { flex: 1 },
  planTitle: { color: COLORS.white, fontSize: 14, fontWeight: '900', letterSpacing: 1 },
  planDate: { color: COLORS.muted, fontSize: 11, marginTop: 5 },
  planStats: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  planKcal: { color: COLORS.pink, fontSize: 16, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' },

  // Estilos Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', padding: 20 },
  modalContent: { backgroundColor: COLORS.bg2, borderWidth: 3, borderColor: COLORS.purple, maxHeight: '80%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, backgroundColor: COLORS.bg1, borderBottomWidth: 2, borderBottomColor: COLORS.purple },
  modalTitle: { color: COLORS.white, fontFamily: FONTS.horror, fontSize: 20, letterSpacing: 2 },
  detailLabel: { color: COLORS.purple, fontWeight: '900', fontSize: 12, letterSpacing: 2, marginBottom: 15 },
  detailStats: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  detailBox: { flex: 1, backgroundColor: '#000', padding: 10, alignItems: 'center', borderWidth: 1, borderColor: COLORS.dim },
  detailBoxLabel: { color: COLORS.muted, fontSize: 9, fontWeight: '900', marginBottom: 5 },
  detailBoxVal: { fontSize: 14, fontWeight: 'bold' },
  portionsGrid: { gap: 10 },
  portionRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.05)' },
  portionName: { color: COLORS.bone, fontSize: 11, fontWeight: '800' },
  portionVal: { color: COLORS.neon, fontSize: 13, fontWeight: '900' },
  headerMiniBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.5,
    borderColor: COLORS.sky,
    backgroundColor: 'rgba(0,0,0,0.65)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  editLbl: { color: COLORS.bone, fontSize: 10, fontWeight: '900', letterSpacing: 1, marginBottom: 6, marginTop: 4 },
  editInput: { backgroundColor: '#000', borderWidth: 1, borderColor: COLORS.dim, borderRadius: RADIUS.sm, color: COLORS.white, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, marginBottom: 10 },
  editChip: { borderWidth: 1, borderColor: COLORS.dim, borderRadius: RADIUS.sm, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#000' },
  saveEditBtn: { backgroundColor: COLORS.sky, borderRadius: RADIUS.sm, paddingVertical: 14, alignItems: 'center', marginTop: 10, marginBottom: 20 },
  saveEditTxt: { color: '#000', fontWeight: '900', fontSize: 13, letterSpacing: 1 },
  metricToggleRow: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  metricBtn: { flex: 1, paddingVertical: 8, paddingHorizontal: 6, borderRadius: 8, borderWidth: 1, borderColor: COLORS.dim, backgroundColor: '#000', alignItems: 'center' },
  metricBtnTxt: { color: COLORS.muted, fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  deltaStrip: { flexDirection: 'row', gap: 8, marginBottom: 10 },
  deltaChip: { flex: 1, backgroundColor: '#000', borderWidth: 1, borderColor: COLORS.bg4, borderRadius: 6, padding: 8 },
  deltaLbl: { color: COLORS.muted, fontSize: 8.5, fontWeight: '900' },
  deltaVal: { fontSize: 11, fontWeight: '900', marginTop: 2 },
  slotModalCard: { backgroundColor: '#000', borderWidth: 1, borderColor: COLORS.bg4, borderRadius: 8, padding: 10 },
  slotModalTitle: { color: COLORS.neon, fontSize: 11, fontWeight: '900' },
  slotModalKcal: { color: COLORS.pink, fontSize: 11, fontWeight: '900' },
  slotModalItems: { color: COLORS.bone, fontSize: 10.5, lineHeight: 16 },
});

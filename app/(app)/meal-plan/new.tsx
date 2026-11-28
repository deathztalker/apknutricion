// app/(app)/meal-plan/new.tsx — Constructor de Plan Alimentario
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity,
  TextInput, ActivityIndicator, Alert, Platform, KeyboardAvoidingView,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mealPlanService } from '../../../lib/supabase';
import NeuralBackground from '@/components/NeuralBackground';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useAuthStore } from '../../../store/authStore';
import { COLORS, FONTS, RADIUS } from '../../../constants/theme';
import { safeImpact, safeSelection, HapticStyle } from '../../../lib/haptics';
import { MealSchedule, MealSlotKey } from '../../../types';
import {
  INTA_EQUIVALENTS as EQUIVALENTES,
  INTA_PRESETS,
  INITIAL_PORTIONS as PORCIONES_INICIALES,
  MEAL_SLOTS,
  createEmptySchedule,
  autoDistributeSchedule,
  computeSlotTotals,
  computeAssignedTotals,
  EquivalentKey,
  Porciones,
  computeMealTotals,
} from '../../../lib/mealPresets';

// ─── Tipos ───────────────────────────────────────────────────────────────────

interface NutrientValues {
  kcal: number;
  prot: number;
  fat: number;
  cho: number;
}

interface Totals extends NutrientValues { }

interface GrupoAlimento {
  titulo: string;
  icono: string;
  color: string;
  items: EquivalentKey[];
}

const GRUPOS: GrupoAlimento[] = [
  {
    titulo: 'Lácteos',
    icono: '🥛',
    color: COLORS.neon,
    items: ['lacteo_bajo_grasa', 'lacteo_alto_grasa'],
  },
  {
    titulo: 'Carnes y proteínas',
    icono: '🥩',
    color: COLORS.purple,
    items: ['carne_baja_grasa', 'carne_media_grasa', 'carne_alta_grasa'],
  },
  {
    titulo: 'Cereales y legumbres',
    icono: '🌾',
    color: COLORS.gold,
    items: ['legumbres', 'cereales_sin_grasa', 'cereales_con_grasa'],
  },
  {
    titulo: 'Verduras',
    icono: '🥦',
    color: '#4ade80',
    items: ['verdura_general', 'verdura_libre'],
  },
  {
    titulo: 'Frutas',
    icono: '🍎',
    color: '#f87171',
    items: ['fruta'],
  },
  {
    titulo: 'Grasas y azúcares',
    icono: '🫒',
    color: '#fb923c',
    items: ['grasa_sin_cho', 'grasa_con_cho', 'azucar'],
  },
];

// ─── Componente principal ─────────────────────────────────────────────────────

export default function ConstructorPlanAlimentario() {
  const { kcal, prot, cho, fat, patientId } = useLocalSearchParams<{
    kcal?: string; prot?: string; cho?: string; fat?: string; patientId?: string;
  }>();
  const { session } = useAuthStore();
  const insets = useSafeAreaInsets();

  const [porciones, setPorciones] = useState<Porciones>(PORCIONES_INICIALES);
  const [schedule, setSchedule] = useState<MealSchedule>(createEmptySchedule);
  const [viewMode, setViewMode] = useState<'portions' | 'schedule'>('portions');
  const [activeSlot, setActiveSlot] = useState<MealSlotKey>('desayuno');
  const [planTitle, setPlanTitle] = useState('');
  const [guardando, setGuardando] = useState(false);

  const objetivos: NutrientValues = useMemo(() => ({
    kcal: parseFloat(kcal ?? '0'),
    prot: parseFloat(prot ?? '0'),
    cho: parseFloat(cho ?? '0'),
    fat: parseFloat(fat ?? '0'),
  }), [kcal, prot, cho, fat]);

  const totales: Totals = useMemo(() => computeMealTotals(porciones), [porciones]);
  const assignedTotals = useMemo(() => computeAssignedTotals(schedule), [schedule]);
  const activeSlotCount = useMemo(
    () =>
      MEAL_SLOTS.filter((s) =>
        Object.values(schedule[s.key] || {}).some((qty) => typeof qty === 'number' && qty > 0)
      ).length,
    [schedule]
  );

  const actualizarPorcion = useCallback((key: EquivalentKey, valor: string) => {
    const normalized = valor.trim().replace(',', '.');
    const n = parseFloat(normalized) || 0;
    setPorciones(prev => ({ ...prev, [key]: Math.max(0, n) }));
  }, []);

  const ajustarPorcion = useCallback((key: EquivalentKey, delta: number) => {
    setPorciones(prev => ({
      ...prev,
      [key]: Math.max(0, Math.round((prev[key] + delta) * 10) / 10),
    }));
  }, []);

  const ajustarSlotPorcion = useCallback((slotKey: MealSlotKey, eqKey: EquivalentKey, delta: number) => {
    setSchedule((prev) => {
      const curr = Number(prev[slotKey]?.[eqKey] || 0);
      const nextVal = Math.max(0, Math.round((curr + delta) * 10) / 10);
      const nextSlot = { ...(prev[slotKey] || {}) };
      if (nextVal <= 0) {
        delete nextSlot[eqKey];
      } else {
        nextSlot[eqKey] = nextVal;
      }
      return { ...prev, [slotKey]: nextSlot };
    });
  }, []);

  const handleGuardar = async () => {
    if (!patientId || !session?.user) {
      Alert.alert('Error', 'No hay un paciente o sesión asociada.');
      return;
    }
    const totalPorciones = Object.values(porciones).reduce((a, b) => a + b, 0);
    if (totalPorciones === 0) {
      Alert.alert('Sin porciones', 'Agrega al menos una porción antes de guardar.');
      return;
    }

    const finalSchedule = activeSlotCount > 0 ? schedule : autoDistributeSchedule(porciones);

    setGuardando(true);
    safeImpact(HapticStyle.Heavy);
    
    try {
      const { error } = await mealPlanService.create({
        patient_id: patientId,
        user_id: session.user.id,
        title: planTitle.trim() || `Plan Alimentario ${new Date().toLocaleDateString('es-CL')}`,
        total_kcal: Math.round(totales.kcal),
        prot_g: Math.round(totales.prot * 10) / 10,
        cho_g: Math.round(totales.cho * 10) / 10,
        fat_g: Math.round(totales.fat * 10) / 10,
        portions: porciones,
        meal_schedule: finalSchedule,
        plan_json: porciones,
      });
      if (error) throw error;
      Alert.alert('✅ Guardado', 'Plan alimentario sincronizado correctamente.', [
        { text: 'Volver', onPress: () => router.back() },
      ]);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Error desconocido';
      Alert.alert('Error al guardar', msg);
    } finally {
      setGuardando(false);
    }
  };

  const porcentajeKcal = objetivos.kcal > 0
    ? Math.round((totales.kcal / objetivos.kcal) * 100)
    : 0;

  return (
    <NeuralBackground>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.container}>
        {/* ── Header ─────────────────────────────────────────────────────── */}
        <ScreenHeader
          title="PLAN ALIMENTARIO"
          subtitle="PORCIONES DE INTERCAMBIO INTA"
          icon="restaurant"
          accentColor={COLORS.neon}
          rightElement={
            objetivos.kcal > 0 ? (
              <View style={styles.kcalBadge}>
                <Text style={[styles.kcalBadgeNum, { color: porcentajeKcal >= 90 && porcentajeKcal <= 110 ? COLORS.neon : COLORS.gold }]}>
                  {porcentajeKcal}%
                </Text>
                <Text style={styles.kcalBadgeLbl}>ADECUACIÓN</Text>
              </View>
            ) : undefined
          }
        />

        <View style={styles.planMetaRow}>
          <TextInput
            style={styles.planTitleInput}
            placeholder="Nombre del plan (opcional)"
            placeholderTextColor={COLORS.dim}
            value={planTitle}
            onChangeText={setPlanTitle}
          />
          <TouchableOpacity
            style={styles.resetBtn}
            onPress={() => {
              safeSelection();
              setPorciones(PORCIONES_INICIALES);
              setSchedule(createEmptySchedule());
            }}
          >
            <Ionicons name="refresh" size={16} color={COLORS.crimson} />
            <Text style={styles.resetBtnTxt}>LIMPIAR</Text>
          </TouchableOpacity>
        </View>

        {/* ── Plantillas rápidas INTA ────────────────────────────────────── */}
        <View style={styles.presetStrip}>
          <Text style={styles.presetStripTitle}>PLANTILLAS INTA RÁPIDAS:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.presetScroll}>
            {INTA_PRESETS.map((preset) => (
              <TouchableOpacity
                key={preset.id}
                style={styles.presetPill}
                onPress={() => {
                  safeSelection();
                  setPorciones(preset.portions);
                  setSchedule(autoDistributeSchedule(preset.portions));
                  if (!planTitle.trim()) {
                    setPlanTitle(`Pauta ${preset.label} · ${preset.tag}`);
                  }
                }}
              >
                <Text style={styles.presetPillVal}>{preset.label}</Text>
                <Text style={styles.presetPillTag}>{preset.tag}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* ── Monitores de macros ─────────────────────────────────────────── */}
        <View style={styles.monitors}>
          <MonitorMacro
            label="Calorías"
            icono="flame"
            actual={totales.kcal}
            objetivo={objetivos.kcal}
            unidad="kcal"
            color={COLORS.orange ?? '#f97316'}
          />
          <MonitorMacro
            label="Proteínas"
            icono="barbell"
            actual={totales.prot}
            objetivo={objetivos.prot}
            unidad="g"
            color={COLORS.purple}
          />
          <MonitorMacro
            label="Carbohidratos"
            icono="nutrition"
            actual={totales.cho}
            objetivo={objetivos.cho}
            unidad="g"
            color={COLORS.gold}
          />
          <MonitorMacro
            label="Grasas"
            icono="water"
            actual={totales.fat}
            objetivo={objetivos.fat}
            unidad="g"
            color={COLORS.neon}
          />
        </View>

        {/* ── Selector Modo: Porciones vs Tiempos de Comida ────────────────── */}
        <View style={styles.modeRow}>
          <TouchableOpacity
            style={[styles.modeBtn, viewMode === 'portions' && styles.modeBtnActive]}
            onPress={() => {
              safeSelection();
              setViewMode('portions');
            }}
          >
            <Text style={[styles.modeTxt, viewMode === 'portions' && styles.modeTxtActive]}>
              1. PORCIONES
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeBtn, viewMode === 'schedule' && styles.modeBtnActive]}
            onPress={() => {
              safeSelection();
              setViewMode('schedule');
            }}
          >
            <Text style={[styles.modeTxt, viewMode === 'schedule' && styles.modeTxtActive]}>
              2. TIEMPOS DE COMIDA ({activeSlotCount}/5)
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── Contenido scrollable ─────────────────────────────────────────── */}
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {viewMode === 'portions' ? (
            GRUPOS.map(grupo => (
              <GrupoEquivalentes
                key={grupo.titulo}
                grupo={grupo}
                porciones={porciones}
                onActualizar={actualizarPorcion}
                onAjustar={ajustarPorcion}
              />
            ))
          ) : (
            <View style={{ gap: 12 }}>
              <TouchableOpacity
                style={styles.autoDistBtn}
                onPress={() => {
                  const totalSum = Object.values(porciones).reduce((a, b) => a + b, 0);
                  if (totalSum <= 0) {
                    Alert.alert('Sin porciones', 'Agrega porciones o elige una plantilla INTA primero.');
                    return;
                  }
                  safeImpact(HapticStyle.Medium);
                  setSchedule(autoDistributeSchedule(porciones));
                }}
              >
                <Ionicons name="sparkles" size={16} color={COLORS.neon} />
                <Text style={styles.autoDistTxt}>AUTO-DISTRIBUIR PORCIONES 🐱</Text>
              </TouchableOpacity>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {MEAL_SLOTS.map((slot) => {
                  const slotTotals = computeSlotTotals(schedule[slot.key]);
                  const isCurrent = activeSlot === slot.key;
                  return (
                    <TouchableOpacity
                      key={slot.key}
                      style={[styles.slotPill, isCurrent && styles.slotPillActive]}
                      onPress={() => {
                        safeSelection();
                        setActiveSlot(slot.key);
                      }}
                    >
                      <Text style={[styles.slotLabel, isCurrent && { color: COLORS.neon }]}>{slot.label}</Text>
                      <Text style={styles.slotTime}>{slot.time} · {Math.round(slotTotals.kcal)} kcal</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {(Object.keys(EQUIVALENTES) as EquivalentKey[]).filter((k) => porciones[k] > 0).length === 0 ? (
                <View style={styles.emptyScheduleCard}>
                  <Text style={styles.emptyScheduleTxt}>
                    No hay porciones diarias cargadas. Elige una plantilla INTA arriba o vuelve a "1. PORCIONES".
                  </Text>
                </View>
              ) : (
                (Object.keys(EQUIVALENTES) as EquivalentKey[])
                  .filter((k) => porciones[k] > 0)
                  .map((eqKey) => {
                    const eq = EQUIVALENTES[eqKey];
                    const target = porciones[eqKey];
                    const assigned = assignedTotals[eqKey] || 0;
                    const slotVal = Number(schedule[activeSlot]?.[eqKey] || 0);
                    const diff = Math.round((assigned - target) * 10) / 10;
                    const badgeColor =
                      Math.abs(diff) < 0.05 ? COLORS.neon : diff > 0 ? COLORS.crimson : COLORS.gold;

                    return (
                      <View key={eqKey} style={styles.schedRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.schedName}>{eq.nombre}</Text>
                          <Text style={[styles.schedMeta, { color: badgeColor }]}>
                            Asignado {assigned} / {target} {Math.abs(diff) < 0.05 ? '✓' : diff > 0 ? '(excede)' : '(faltan)'}
                          </Text>
                        </View>
                        <View style={styles.stepper}>
                          <TouchableOpacity
                            style={[styles.stepBtn, { borderColor: COLORS.dim, borderRadius: 6 }]}
                            onPress={() => {
                              safeSelection();
                              ajustarSlotPorcion(activeSlot, eqKey, -0.5);
                            }}
                          >
                            <Ionicons name="remove" size={16} color={COLORS.bone} />
                          </TouchableOpacity>
                          <Text style={[styles.schedVal, { color: slotVal > 0 ? COLORS.neon : COLORS.dim }]}>
                            {slotVal}
                          </Text>
                          <TouchableOpacity
                            style={[styles.stepBtn, { borderColor: COLORS.neon, borderRadius: 6 }]}
                            onPress={() => {
                              safeSelection();
                              ajustarSlotPorcion(activeSlot, eqKey, 0.5);
                            }}
                          >
                            <Ionicons name="add" size={16} color={COLORS.neon} />
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })
              )}
            </View>
          )}

          {/* ── Resumen de macros ─────────────────────────────────────────── */}
          <View style={styles.resumenCard}>
            <Text style={styles.resumenTitulo}>Resumen del plan</Text>
            <View style={styles.resumenFila}>
              {(['kcal', 'prot', 'cho', 'fat'] as const).map(k => {
                const valor = totales[k];
                const obj = objetivos[k];
                const delta = obj > 0 ? valor - obj : 0;
                const color = Math.abs(delta) < obj * 0.05
                  ? COLORS.neon
                  : delta > 0 ? '#f87171' : COLORS.gold;
                return (
                  <View key={k} style={styles.resumenItem}>
                    <Text style={[styles.resumenValor, { color }]}>
                      {Math.round(valor)}
                    </Text>
                    <Text style={styles.resumenLabel}>
                      {k === 'kcal' ? 'kcal' : `${k.toUpperCase()} g`}
                    </Text>
                    {obj > 0 && (
                      <Text style={[styles.resumenDelta, { color }]}>
                        {delta > 0 ? '+' : ''}{Math.round(delta)}
                      </Text>
                    )}
                  </View>
                );
              })}
            </View>
          </View>

          {/* ── Botón guardar ─────────────────────────────────────────────── */}
          <TouchableOpacity
            style={[styles.btnGuardar, guardando && { opacity: 0.6 }]}
            onPress={handleGuardar}
            disabled={guardando}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={[COLORS.neon, '#00c47a']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={styles.btnGradient}
            >
              {guardando ? (
                <ActivityIndicator color="#000" />
              ) : (
                <>
                  <Ionicons name="cloud-upload-outline" size={20} color="#000" />
                  <Text style={styles.btnTexto}>Guardar plan alimentario</Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </NeuralBackground>
  );
}

// ─── Monitor de macronutriente ────────────────────────────────────────────────

interface MonitorMacroProps {
  label: string;
  icono: string;
  actual: number;
  objetivo: number;
  unidad: string;
  color: string;
}

function MonitorMacro({ label, icono, actual, objetivo, unidad, color }: MonitorMacroProps) {
  const porcentaje = objetivo > 0 ? Math.min(100, (actual / objetivo) * 100) : 0;
  const delta = objetivo > 0 ? actual - objetivo : 0;
  const excede = delta > objetivo * 0.05;
  const enRango = Math.abs(delta) <= objetivo * 0.05;

  const colorBar = excede ? '#f87171' : enRango ? COLORS.neon : COLORS.gold;

  return (
    <View style={[styles.monitor, { borderTopColor: color }]}>
      <View style={styles.monitorHeader}>
        <Ionicons name={icono as any} size={13} color={color} />
        <Text style={styles.monitorLabel}>{label}</Text>
      </View>
      <Text style={[styles.monitorValor, { color: colorBar }]}>
        {Math.round(actual)}
        <Text style={styles.monitorObjetivo}>/{objetivo > 0 ? Math.round(objetivo) : '—'} {unidad}</Text>
      </Text>
      <View style={styles.barraFondo}>
        <View style={[styles.barraRelleno, { width: `${porcentaje}%`, backgroundColor: colorBar }]} />
      </View>
      {objetivo > 0 && (
        <Text style={[styles.monitorDelta, { color: colorBar }]}>
          {excede ? `+${Math.round(delta)} excedido` : enRango ? 'En objetivo ✓' : `${Math.round(delta)} por asignar`}
        </Text>
      )}
    </View>
  );
}

// ─── Grupo de equivalentes ────────────────────────────────────────────────────

interface GrupoEquivalentesProps {
  grupo: GrupoAlimento;
  porciones: Porciones;
  onActualizar: (key: EquivalentKey, valor: string) => void;
  onAjustar: (key: EquivalentKey, delta: number) => void;
}

function GrupoEquivalentes({ grupo, porciones, onActualizar, onAjustar }: GrupoEquivalentesProps) {
  const totalKcalGrupo = grupo.items.reduce((acc, key) => {
    const eq = EQUIVALENTES[key as EquivalentKey];
    return acc + (eq ? eq.kcal * (porciones[key as EquivalentKey] ?? 0) : 0);
  }, 0);

  return (
    <View style={styles.grupo}>
      <View style={[styles.grupoHeader, { borderLeftColor: grupo.color }]}>
        <Text style={styles.grupoIcono}>{grupo.icono}</Text>
        <Text style={styles.grupoTitulo}>{grupo.titulo}</Text>
        {totalKcalGrupo > 0 && (
          <View style={[styles.grupoBadge, { backgroundColor: grupo.color + '22', borderColor: grupo.color + '44' }]}>
            <Text style={[styles.grupoBadgeTxt, { color: grupo.color }]}>
              {Math.round(totalKcalGrupo)} kcal
            </Text>
          </View>
        )}
      </View>

      {grupo.items.map(key => {
        const eq = EQUIVALENTES[key as EquivalentKey];
        if (!eq) return null;
        return (
          <TarjetaPorcion
            key={key}
            alimentoKey={key as EquivalentKey}
            eq={eq}
            valor={porciones[key as EquivalentKey] ?? 0}
            color={grupo.color}
            onActualizar={onActualizar}
            onAjustar={onAjustar}
          />
        );
      })}
    </View>
  );
}

// ─── Tarjeta de porción individual ───────────────────────────────────────────

interface TarjetaPorcionProps {
  alimentoKey: EquivalentKey;
  eq: typeof EQUIVALENTES[EquivalentKey];
  valor: number;
  color: string;
  onActualizar: (key: EquivalentKey, valor: string) => void;
  onAjustar: (key: EquivalentKey, delta: number) => void;
}

function TarjetaPorcion({ alimentoKey, eq, valor, color, onActualizar, onAjustar }: TarjetaPorcionProps) {
  const kcalTotal = Math.round(eq.kcal * valor);
  const activo = valor > 0;
  const [draft, setDraft] = useState(valor > 0 ? String(valor) : '0');

  useEffect(() => {
    const parsedDraft = parseFloat(draft.replace(',', '.'));
    if (isNaN(parsedDraft) && valor === 0) return;
    if (parsedDraft !== valor) {
      setDraft(valor > 0 ? String(valor) : '0');
    }
  }, [valor]);

  return (
    <View style={[styles.tarjeta, activo && { borderColor: color + '55', backgroundColor: color + '08' }]}>
      <View style={styles.tarjetaInfo}>
        <Text style={[styles.tarjetaNombre, activo && { color: COLORS.text }]}>{eq.nombre}</Text>
        <Text style={styles.tarjetaEjemplo}>{eq.ejemplo}</Text>
        <View style={styles.tarjetaMacros}>
          <Text style={styles.macroChip}>⚡{eq.kcal} kcal</Text>
          {eq.prot > 0 && <Text style={styles.macroChip}>🥩 {eq.prot}g P</Text>}
          {eq.cho > 0 && <Text style={styles.macroChip}>🌾 {eq.cho}g C</Text>}
          {eq.fat > 0 && <Text style={styles.macroChip}>🫒 {eq.fat}g G</Text>}
        </View>
      </View>

      <View style={styles.tarjetaControles}>
        {activo && (
          <Text style={[styles.tarjetaKcal, { color }]}>{kcalTotal} kcal</Text>
        )}
        <View style={styles.stepper}>
          <TouchableOpacity
            onPress={() => onAjustar(alimentoKey, -0.5)}
            style={[styles.stepBtn, { borderColor: color + '44' }]}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="remove" size={14} color={color} />
          </TouchableOpacity>

          <TextInput
            style={[styles.input, { color: activo ? color : COLORS.muted }]}
            keyboardType="decimal-pad"
            value={draft}
            onChangeText={(v) => {
              setDraft(v);
              onActualizar(alimentoKey, v);
            }}
            onBlur={() => setDraft(valor > 0 ? String(valor) : '0')}
            selectTextOnFocus
          />

          <TouchableOpacity
            onPress={() => onAjustar(alimentoKey, 0.5)}
            style={[styles.stepBtn, { borderColor: color + '44' }]}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="add" size={14} color={color} />
          </TouchableOpacity>
        </View>
        <Text style={styles.tarjetaUnidad}>porciones</Text>
      </View>
    </View>
  );
}

// ─── Estilos ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1 },

  // Header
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
  kcalBadge: {
    alignItems: 'center', backgroundColor: 'rgba(0,255,136,0.1)',
    borderRadius: 10, borderWidth: 1, borderColor: 'rgba(0,255,136,0.25)',
    paddingHorizontal: 12, paddingVertical: 6,
  },
  kcalBadgeNum: { fontSize: 16, fontWeight: '900', color: COLORS.neon },
  kcalBadgeLbl: { fontSize: 9, color: COLORS.muted, marginTop: 1 },

  // Monitores
  monitors: {
    flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingVertical: 12,
    flexWrap: 'wrap',
  },
  monitor: {
    flexBasis: '47%', flexGrow: 1, minWidth: 140, backgroundColor: 'rgba(10,10,15,0.7)',
    borderWidth: 1.5, borderColor: COLORS.dim, borderRadius: 8,
    padding: 12, gap: 6,
    position: 'relative',
    shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 8
  },
  monitorHeader: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  monitorLabel: { fontSize: 10, color: COLORS.muted, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 1 },
  monitorValor: { fontSize: 18, fontWeight: '900', fontFamily: FONTS.space },
  monitorObjetivo: { fontSize: 10, color: COLORS.muted, fontWeight: '900' },
  monitorDelta: { fontSize: 9, fontWeight: '900', marginTop: 5 },
  barraFondo: { height: 4, backgroundColor: 'rgba(255,255,255,0.1)', marginTop: 8 },
  barraRelleno: { height: '100%' },

  // Scroll
  scrollContent: { padding: 16, paddingBottom: 48, gap: 20 },

  // Grupo
  grupo: {
    backgroundColor: 'rgba(10,10,20,0.85)', borderRadius: RADIUS.lg,
    borderWidth: 1, borderColor: 'rgba(0,255,136,0.2)', overflow: 'hidden',
    shadowColor: COLORS.neon,
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 8,
  },
  grupoHeader: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 16, paddingVertical: 12,
    borderLeftWidth: 4, backgroundColor: 'rgba(0,0,0,0.2)',
  },
  grupoIcono: { fontSize: 18 },
  grupoTitulo: { flex: 1, fontSize: 13, fontWeight: '700', color: COLORS.text, letterSpacing: 0.3 },
  grupoBadge: { borderRadius: 20, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 3 },
  grupoBadgeTxt: { fontSize: 11, fontWeight: '700' },

  // Tarjeta de porción
  tarjeta: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 16, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1, borderColor: 'transparent',
    marginHorizontal: 8, marginBottom: 6, borderRadius: 10,
  },
  tarjetaInfo: { flex: 1, gap: 3 },
  tarjetaNombre: { fontSize: 13, fontWeight: '600', color: COLORS.muted },
  tarjetaEjemplo: { fontSize: 11, color: COLORS.dim, lineHeight: 15 },
  tarjetaMacros: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 },
  macroChip: { fontSize: 10, color: COLORS.muted, backgroundColor: 'rgba(255,255,255,0.05)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },

  tarjetaControles: { alignItems: 'center', gap: 4 },
  tarjetaKcal: { fontSize: 11, fontWeight: '700' },
  tarjetaUnidad: { fontSize: 9.5, color: COLORS.dim },

  stepper: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stepBtn: {
    width: 35, height: 35,
    borderWidth: 2, backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center', justifyContent: 'center',
  },
  input: {
    width: 44, textAlign: 'center', fontSize: 18, fontWeight: '900',
    fontFamily: FONTS.space,
  },

  // Resumen
  resumenCard: {
    backgroundColor: 'rgba(0,255,136,0.05)',
    borderRadius: 14, borderWidth: 1, borderColor: 'rgba(0,255,136,0.18)',
    padding: 16, gap: 12,
  },
  resumenTitulo: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  resumenFila: { flexDirection: 'row', justifyContent: 'space-around' },
  resumenItem: { alignItems: 'center', gap: 2 },
  resumenValor: { fontSize: 20, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace' },
  resumenLabel: { fontSize: 10, color: COLORS.muted, textTransform: 'uppercase' },
  resumenDelta: { fontSize: 10, fontWeight: '700' },

  // Botón guardar
  btnGuardar: { borderRadius: 14, overflow: 'hidden', marginTop: 4 },
  btnGradient: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 10, paddingVertical: 16,
  },
  btnTexto: { fontSize: 15, fontWeight: '800', color: '#000', letterSpacing: 0.3 },
  planMetaRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 12, alignItems: 'center' },
  planTitleInput: { flex: 1, backgroundColor: '#000', borderWidth: 1, borderColor: COLORS.dim, borderRadius: 8, color: COLORS.white, paddingHorizontal: 12, paddingVertical: 8, fontSize: 12 },
  resetBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderColor: COLORS.crimson, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: 'rgba(255,0,60,0.08)' },
  resetBtnTxt: { color: COLORS.crimson, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  presetStrip: { paddingHorizontal: 20, paddingTop: 10, gap: 6 },
  presetStripTitle: { color: COLORS.muted, fontSize: 9.5, fontWeight: '900', letterSpacing: 0.8 },
  presetScroll: { gap: 8, paddingRight: 16 },
  presetPill: {
    backgroundColor: 'rgba(0,0,0,0.65)',
    borderWidth: 1,
    borderColor: 'rgba(0,255,159,0.35)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  presetPillVal: { color: COLORS.neon, fontSize: 11, fontWeight: '900' },
  presetPillTag: { color: COLORS.muted, fontSize: 9.5, marginTop: 1 },
  modeRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 10 },
  modeBtn: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.dim,
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  modeBtnActive: { borderColor: COLORS.neon, backgroundColor: 'rgba(0,255,159,0.12)' },
  modeTxt: { color: COLORS.muted, fontSize: 10.5, fontWeight: '900', letterSpacing: 0.6 },
  modeTxtActive: { color: COLORS.neon },
  autoDistBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.neon,
    backgroundColor: 'rgba(0,255,159,0.1)',
  },
  autoDistTxt: { color: COLORS.neon, fontSize: 12, fontWeight: '900', letterSpacing: 0.8 },
  slotPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.dim,
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  slotPillActive: { borderColor: COLORS.neon, backgroundColor: 'rgba(0,255,159,0.12)' },
  slotLabel: { color: COLORS.bone, fontSize: 12, fontWeight: '900' },
  slotTime: { color: COLORS.muted, fontSize: 9.5, marginTop: 2 },
  schedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(10,10,20,0.85)',
    borderWidth: 1,
    borderColor: COLORS.bg4,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  schedName: { color: COLORS.white, fontSize: 13, fontWeight: '800' },
  schedMeta: { fontSize: 10.5, fontWeight: '800', marginTop: 2 },
  schedVal: { width: 34, textAlign: 'center', fontSize: 15, fontWeight: '900', fontFamily: FONTS.space },
  emptyScheduleCard: {
    padding: 18,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.dim,
    borderRadius: 10,
  },
  emptyScheduleTxt: { color: COLORS.muted, fontSize: 12, textAlign: 'center', lineHeight: 18 },
});
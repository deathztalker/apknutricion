import React, { useRef, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  PanResponder,
  Platform,
  KeyboardAvoidingView,
  useWindowDimensions,
  Alert,
} from 'react-native';

import { COLORS, FONTS } from '../../constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Line } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import NeuralBackground from '../../components/NeuralBackground';
import TerminalBackground from '../../components/TerminalBackground';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { AppBottomNav } from '../../components/ui/AppBottomNav';
import { useCalculatorCore } from '../../hooks/useCalculatorCore';
import { safeImpact, safeSelection, HapticStyle } from '../../lib/haptics';

// Import Tabs
import ScannerTab from '../../components/tabs/ScannerTab';
import AnamnesisTab from '../../components/tabs/AnamnesisTab';
import MacrosTab from '../../components/tabs/MacrosTab';
import CineantroTab from '../../components/tabs/CineantroTab';
import ClinicalTab from '../../components/tabs/ClinicalTab';
import AITab from '../../components/tabs/AITab';
import HistoryTab from '../../components/tabs/HistoryTab';
import TablesTab from '../../components/tabs/TablesTab';

const TABS = ['scanner', 'anamnesis', 'macros', 'sports', 'clinical', 'ai', 'history', 'tables'] as const;

const NODES = [
  { id: 'scanner', label: 'BIOMETRÍA', icon: 'finger-print', x: 20, y: 20, color: COLORS.sky },
  { id: 'anamnesis', label: 'ANAMNESIS', icon: 'medical', x: 80, y: 20, color: COLORS.gold },
  { id: 'macros', label: 'NUTRIENTES', icon: 'nutrition', x: 15, y: 50, color: COLORS.pink },
  { id: 'sports', label: 'CINEANTRO', icon: 'body', x: 85, y: 50, color: COLORS.poison },
  { id: 'clinical', label: 'CLÍNICA', icon: 'medkit', x: 25, y: 80, color: COLORS.purple },
  { id: 'history', label: 'REGISTROS', icon: 'server', x: 75, y: 80, color: COLORS.gold },
  { id: 'ai', label: 'IA NÚCLEO', icon: 'nuclear', x: 50, y: 90, color: COLORS.crimson },
  { id: 'centro', label: 'DASHBOARD', icon: 'planet', x: 50, y: 50, color: COLORS.neon },
];

const CONNECTIONS = [
  [0, 7], [1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7],
  [0, 2], [1, 3], [4, 6], [5, 6],
];

const hexToRgb = (hex: string) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? `${parseInt(result[1], 16)}, ${parseInt(result[2], 16)}, ${parseInt(result[3], 16)}` : '0,0,0';
};

const FlowingLine = ({
  start,
  end,
  width,
  containerHeight,
}: {
  start: number;
  end: number;
  width: number;
  containerHeight: number;
}) => (
  <Line
    x1={(NODES[start].x / 100) * width}
    y1={(NODES[start].y / 100) * containerHeight}
    x2={(NODES[end].x / 100) * width}
    y2={(NODES[end].y / 100) * containerHeight}
    stroke={COLORS.neon}
    strokeWidth="1.5"
    strokeDasharray="4,6"
    opacity={0.6}
  />
);

const SynapticNode = ({
  node,
  width,
  containerHeight,
  onPress,
}: {
  node: any;
  width: number;
  containerHeight: number;
  onPress: () => void;
}) => {
  const isHub = node.id === 'centro';
  const SIZE = isHub ? 92 : 72;
  const RADIUS = SIZE / 2;
  return (
    <View
      style={{
        position: 'absolute',
        left: (node.x / 100) * width - RADIUS,
        top: (node.y / 100) * containerHeight - RADIUS,
        width: SIZE,
        height: SIZE,
      }}
    >
      <TouchableOpacity
        style={[
          styles.synapticNode,
          { width: SIZE, height: SIZE, borderRadius: RADIUS, borderColor: node.color, shadowColor: node.color },
        ]}
        onPress={onPress}
      >
        <LinearGradient
          colors={[`rgba(${hexToRgb(node.color)}, 0.5)`, 'rgba(0,0,0,0.9)']}
          style={[StyleSheet.absoluteFillObject, { borderRadius: RADIUS }]}
          locations={[0, 0.8]}
        />
        <Ionicons name={node.icon as any} size={isHub ? 32 : 24} color={node.color} />
        <Text
          style={[
            styles.synapticText,
            {
              color: node.color,
              textShadowColor: node.color,
              textShadowRadius: 8,
              fontSize: isHub ? 10 : 8,
            },
          ]}
        >
          {node.label}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

export default function Calculator() {
  const { patientId, tab, hub } = useLocalSearchParams<{ patientId?: string; tab?: string; hub?: string }>();
  const core = useCalculatorCore(patientId);
  const { activeTab, setActiveTab } = core;

  const [isHubView, setIsHubView] = React.useState(hub === '1');
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const containerHeight = Math.min(height * 0.72, 560);

  useEffect(() => {
    if (tab && (TABS as readonly string[]).includes(tab)) {
      setActiveTab(tab as (typeof TABS)[number]);
      setIsHubView(false);
    }
  }, [tab]);

  useEffect(() => {
    if (hub === '1') {
      setIsHubView(true);
    }
  }, [hub]);

  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_evt, gestureState) =>
        Math.abs(gestureState.dx) > 50 && Math.abs(gestureState.dy) < 30,
      onPanResponderRelease: (_evt, gestureState) => {
        const currentIndex = TABS.indexOf(activeTabRef.current);
        if (gestureState.dx > 50 && currentIndex > 0) setActiveTab(TABS[currentIndex - 1]);
        else if (gestureState.dx < -50 && currentIndex < TABS.length - 1) setActiveTab(TABS[currentIndex + 1]);
      },
    })
  ).current;

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.key >= '1' && e.key <= '8') {
        e.preventDefault();
        const index = parseInt(e.key, 10) - 1;
        if (index < TABS.length) setActiveTab(TABS[index]);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  if (isHubView) {
    return (
      <NeuralBackground>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ position: 'absolute', top: Math.max(insets.top, 20) + 10, width: '100%', alignItems: 'center', paddingHorizontal: 16 }}>
            <Text style={{ fontFamily: FONTS.horror, color: COLORS.neon, fontSize: 24, letterSpacing: 2 }}>
              RED SINÁPTICA
            </Text>
            <Text style={{ color: COLORS.muted, fontSize: 10, letterSpacing: 1.5, marginTop: 2 }}>
              MEOW CLUB · RED SINÁPTICA 🐱💀
            </Text>
            <TouchableOpacity
              style={styles.hubTablesBtn}
              onPress={() => {
                safeSelection();
                setActiveTab('tables');
                setIsHubView(false);
              }}
            >
              <Ionicons name="grid" size={14} color={COLORS.bone} />
              <Text style={styles.hubTablesTxt}>BIBLIOTECA CLÍNICA</Text>
            </TouchableOpacity>
          </View>

          <View style={{ width: '100%', height: containerHeight, position: 'relative', marginTop: 40 }}>
            <Svg style={StyleSheet.absoluteFill}>
              {CONNECTIONS.map(([start, end], i) => (
                <FlowingLine key={i} start={start} end={end} width={width} containerHeight={containerHeight} />
              ))}
            </Svg>
            {NODES.map((node) => (
              <SynapticNode
                key={node.id}
                node={node}
                width={width}
                containerHeight={containerHeight}
                onPress={() => {
                  safeImpact(HapticStyle.Heavy);
                  if (node.id === 'centro') router.replace('/(app)/dashboard');
                  else if (node.id === 'ai') router.push('/(app)/ai-chat');
                  else {
                    setActiveTab(node.id as any);
                    setIsHubView(false);
                  }
                }}
              />
            ))}
          </View>
          <TouchableOpacity
            style={styles.hubExitBtn}
            onPress={() => {
              safeSelection();
              setIsHubView(false);
            }}
          >
            <Ionicons name="calculator" size={14} color={COLORS.neon} />
            <Text style={styles.hubExitTxt}>VISTA CALCULADORA</Text>
          </TouchableOpacity>
        </View>
      </NeuralBackground>
    );
  }

  const hasGuestInputs = Boolean(!patientId && (core.form?.weight_kg || core.form?.height_cm));
  const tabCompletion: Record<string, boolean> = {
    scanner: Boolean(core.form?.weight_kg && core.form?.height_cm),
    anamnesis: Boolean((core.form?.pathologies?.length ?? 0) > 0 || (core.form?.allergies?.length ?? 0) > 0 || core.form?.observations),
    macros: Boolean(core.results?.macros),
    sports: Boolean(core.form?.fold_triceps || core.form?.fold_subscapular || core.form?.fold_supraspinal),
    clinical: Boolean(core.form?.creatinine || core.form?.grip_strength_kg || core.form?.mna_score != null || core.form?.vgs_status),
    ai: Boolean(core.aiAnalysis),
  };

  const handleResetCalculation = () => {
    Alert.alert('NUEVO CÁLCULO', '¿Limpiar los datos actuales para iniciar una nueva evaluación?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Limpiar',
        style: 'destructive',
        onPress: () => {
          safeSelection();
          core.setForm({
            weight_kg: '', height_cm: '', waist_cm: '', systolic_bp: '', diastolic_bp: '',
            activity_factor: '1.2', macro_prot_pct: '20', macro_cho_pct: '50', macro_fat_pct: '30',
            fold_triceps: '', fold_subscapular: '', fold_supraspinal: '', fold_abdominal: '', fold_calf: '',
            diameter_humerus: '', diameter_femur: '', perimeter_arm: '', perimeter_calf: '',
            creatinine: '', knee_height_cm: '', usual_weight_kg: '', weight_loss_weeks: '',
            med_dose: '', med_conc: '', observations: '',
            diet_type: 'Omnívora', liquid_intake: '1 a 2 Litros', digestion_status: 'Normal',
            pathologies: [], allergies: [], grip_strength_kg: '', calf_circumference_cm: '',
            mna_score: undefined, vgs_status: undefined, professional_indications: '',
          });
          core.setPatient({ full_name: '', age: 0, sex: 'M', insurance: 'FONASA' });
          core.setAiAnalysis(null);
        },
      },
    ]);
  };

  return (
    <TerminalBackground>
      <View style={{ flex: 1 }} {...panResponder.panHandlers}>
        <ScreenHeader
          title={activeTab === 'tables' ? 'BIBLIOTECA CLÍNICA' : 'EVALUADOR CLÍNICO'}
          subtitle={NODES.find((n) => n.id === activeTab)?.label || 'MINSAL 2026'}
          icon={activeTab === 'tables' ? 'book' : 'calculator'}
          accentColor={activeTab === 'tables' ? COLORS.gold : COLORS.neon}
          showBack={Boolean(patientId)}
          rightElement={
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {hasGuestInputs && (
                <TouchableOpacity onPress={handleResetCalculation} style={[styles.hubToggleBtn, { borderColor: COLORS.crimson, backgroundColor: 'rgba(255,0,60,0.12)' }]}>
                  <Ionicons name="refresh" size={14} color={COLORS.crimson} />
                  <Text style={[styles.hubToggleTxt, { color: COLORS.crimson }]}>NUEVO</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={() => {
                  safeSelection();
                  setIsHubView(true);
                }}
                style={styles.hubToggleBtn}
              >
                <Ionicons name="git-network" size={15} color={COLORS.orange} />
                <Text style={styles.hubToggleTxt}>HUB</Text>
              </TouchableOpacity>
            </View>
          }
        />

        {Boolean(patientId) && (
          <View style={styles.patientBanner}>
            <Ionicons name="people" size={14} color={COLORS.neon} />
            <Text style={styles.patientBannerName} numberOfLines={1}>
              {core.patient?.full_name || 'PACIENTE ACTIVO'}
            </Text>
            <Text style={styles.patientBannerMeta} numberOfLines={1}>
              {[
                core.form?.weight_kg ? `${core.form.weight_kg} kg` : null,
                core.form?.height_cm ? `${core.form.height_cm} cm` : null,
                core.patient?.age ? `${core.patient.age} años` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </View>
        )}

        <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.tabContainer}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabScroll}>
              <TabItem id="scanner" label="ESCANER" icon="scan" active={activeTab} onPress={setActiveTab} color={COLORS.crimson} hasData={tabCompletion.scanner} />
              <TabItem id="anamnesis" label="ANAMNESIS" icon="list" active={activeTab} onPress={setActiveTab} color={COLORS.sky} hasData={tabCompletion.anamnesis} />
              <TabItem id="macros" label="MACROS" icon="pie-chart" active={activeTab} onPress={setActiveTab} color={COLORS.pink} hasData={tabCompletion.macros} />
              <TabItem id="sports" label="DEPORTIVA" icon="fitness" active={activeTab} onPress={setActiveTab} color={COLORS.poison} hasData={tabCompletion.sports} />
              <TabItem id="clinical" label="CLÍNICA" icon="medkit" active={activeTab} onPress={setActiveTab} color={COLORS.purple} hasData={tabCompletion.clinical} />
              <TabItem id="ai" label="NEURAL IA" icon="hardware-chip" active={activeTab} onPress={setActiveTab} color={COLORS.crimson} hasData={tabCompletion.ai} />
              <TabItem id="history" label="HISTORIAL" icon="server" active={activeTab} onPress={setActiveTab} color={COLORS.gold} />
              <TabItem id="tables" label="BIBLIOTECA" icon="grid" active={activeTab} onPress={setActiveTab} color={COLORS.bone} />
            </ScrollView>
          </View>

          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <View>
              {activeTab === 'scanner' && (
                <ScannerTab
                  patient={core.patient}
                  setPatient={core.setPatient}
                  form={core.form}
                  setForm={core.setForm}
                  results={core.results}
                />
              )}
              {activeTab === 'anamnesis' && <AnamnesisTab form={core.form} setForm={core.setForm} />}
              {activeTab === 'macros' && <MacrosTab form={core.form} setForm={core.setForm} results={core.results} />}
              {activeTab === 'sports' && <CineantroTab form={core.form} setForm={core.setForm} results={core.results} />}
              {activeTab === 'clinical' && <ClinicalTab form={core.form} setForm={core.setForm} results={core.results} />}
              {activeTab === 'ai' && (
                <AITab
                  patientId={patientId}
                  patient={core.patient}
                  form={core.form}
                  setForm={core.setForm}
                  results={core.results}
                  aiAnalysis={core.aiAnalysis}
                  loading={core.loading}
                  globalHistory={core.globalHistory}
                  buildCurrentRecord={core.buildRecordData}
                  onAnalyze={core.handleAINeuralDissection}
                />
              )}
              {activeTab === 'history' && (
                <HistoryTab
                  session={core.session}
                  patientId={patientId}
                  globalHistory={core.globalHistory}
                  guestRecords={core.guestRecords}
                  searchHistory={core.searchHistory}
                  setSearchHistory={core.setSearchHistory}
                  fetchGlobalHistory={core.fetchGlobalHistory}
                  handleExportData={core.handleExportData}
                  onSelectRecord={core.loadRecordIntoForm}
                />
              )}
              {activeTab === 'tables' && <TablesTab />}
            </View>

            {(activeTab === 'scanner' ||
              activeTab === 'anamnesis' ||
              activeTab === 'macros' ||
              activeTab === 'sports' ||
              activeTab === 'clinical') && (
              <TouchableOpacity style={styles.mainActionBtn} onPress={core.handleSave} disabled={core.saving}>
                <Ionicons name="cloud-upload" size={28} color={COLORS.white} />
                <Text style={styles.mainActionText}>{core.saving ? 'GUARDANDO...' : 'GUARDAR EXPEDIENTE'}</Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        </KeyboardAvoidingView>

        {!patientId && <AppBottomNav active={activeTab === 'tables' ? 'tables' : 'calculator'} />}
      </View>
    </TerminalBackground>
  );
}

function TabItem({ id, label, icon, active, onPress, color, hasData }: any) {
  const isActive = active === id;
  return (
    <TouchableOpacity
      style={[styles.tab, isActive && { borderBottomColor: color, backgroundColor: 'rgba(255,255,255,0.1)' }]}
      onPress={() => onPress(id)}
    >
      <Ionicons name={icon as any} size={18} color={isActive ? color : COLORS.muted} />
      <Text style={[styles.tabText, isActive && { color, fontWeight: '900' }]}>{label}</Text>
      {hasData && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  tabContainer: { backgroundColor: 'rgba(5,5,10,0.9)', borderBottomWidth: 1, borderBottomColor: COLORS.crimson },
  tabScroll: { paddingHorizontal: 5 },
  tab: {
    paddingHorizontal: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  tabText: { color: COLORS.muted, fontSize: 11, letterSpacing: 1, fontWeight: 'bold' },
  scrollContent: { padding: 16, paddingBottom: 80 },
  mainActionBtn: {
    backgroundColor: COLORS.crimson,
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginTop: 30,
    shadowColor: COLORS.crimson,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 15,
    elevation: 10,
    borderRadius: 8,
  },
  mainActionText: { color: COLORS.white, fontFamily: FONTS.horror, fontSize: 20, letterSpacing: 2 },
  synapticNode: {
    backgroundColor: 'rgba(0,0,0,0.85)',
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
    shadowOpacity: 0.8,
    shadowRadius: 12,
    elevation: 10,
  },
  synapticText: { fontSize: 8, fontWeight: '900', marginTop: 4, letterSpacing: 1, textAlign: 'center' },
  hubTablesBtn: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.dim,
    backgroundColor: 'rgba(0,0,0,0.75)',
  },
  hubTablesTxt: { color: COLORS.bone, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  hubToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.orange,
    backgroundColor: 'rgba(255, 107, 0, 0.12)',
  },
  hubToggleTxt: { color: COLORS.orange, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  hubExitBtn: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.neon,
    backgroundColor: 'rgba(0, 255, 159, 0.1)',
  },
  hubExitTxt: { color: COLORS.neon, fontSize: 11, fontWeight: '900', letterSpacing: 1 },
  patientBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: 'rgba(0, 255, 159, 0.08)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0, 255, 159, 0.25)',
  },
  patientBannerName: {
    flex: 1,
    color: COLORS.neon,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  patientBannerMeta: {
    color: COLORS.bone,
    fontSize: 10,
    fontFamily: FONTS.space,
  },
});

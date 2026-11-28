import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, ActivityIndicator, TouchableOpacity, Dimensions, Modal, Alert, Platform, KeyboardAvoidingView } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { COLORS, FONTS, RADIUS } from '../../../../constants/theme';
import { biochemicalService, patientService } from '../../../../lib/supabase';
import { labStatus, LAB_RANGES, formatDate, calcHOMAIR } from '../../../../lib/calculations';
import { safeSelection, safeImpact, HapticStyle } from '../../../../lib/haptics';
import { LineChart } from 'react-native-chart-kit';
import { Ionicons } from '@expo/vector-icons';
import NeuralBackground from '../../../../components/NeuralBackground';
import { useAuthStore } from '../../../../store/authStore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const SCREEN_WIDTH = Dimensions.get('window').width;

export default function LabsTerminal() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuthStore();
  const insets = useSafeAreaInsets();
  const [records, setRecords] = useState<any[]>([]);
  const [patientSex, setPatientSex] = useState<'M' | 'F' | ''>('');
  const [loading, setLoading] = useState(true);
  const [modalVisible, setModalVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newLab, setNewLab] = useState({
    glucose_mg: '',
    insulin_u: '',
    hba1c: '',
    total_chol: '',
    hdl: '',
    ldl: '',
    triglycerides: '',
    uric_acid: '',
    tsh: '',
    vitamin_d: '',
  });

  useEffect(() => {
    fetchLabs();
  }, [id]);

  const fetchLabs = async () => {
    try {
      const [labRes, patRes] = await Promise.all([
        biochemicalService.getByPatient(id),
        patientService.getById(id),
      ]);
      if (labRes.error) throw labRes.error;
      setRecords(labRes.data || []);
      setPatientSex((patRes.data?.sex as 'M' | 'F' | '') || '');
    } catch (error) {
      console.error('Error fetching labs:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddLab = async () => {
    setSaving(true);
    try {
      if (!session?.user) throw new Error('No autorizado');

      const num = (v: string) => {
        const parsed = parseFloat(v.replace(',', '.'));
        return isNaN(parsed) ? null : parsed;
      };
      const glucose_mg = num(newLab.glucose_mg);
      const insulin_u = num(newLab.insulin_u);
      const homa = glucose_mg && insulin_u ? calcHOMAIR(glucose_mg, insulin_u)?.value ?? null : null;

      const { error } = await biochemicalService.create({
        patient_id: id,
        user_id: session.user.id,
        exam_date: new Date().toISOString(),
        glucose_mg,
        insulin_u,
        homa_ir: homa,
        hba1c: num(newLab.hba1c),
        total_chol: num(newLab.total_chol),
        hdl: num(newLab.hdl),
        ldl: num(newLab.ldl),
        triglycerides: num(newLab.triglycerides),
        uric_acid: num(newLab.uric_acid),
        tsh: num(newLab.tsh),
        vitamin_d: num(newLab.vitamin_d),
      });

      if (error) throw error;

      setModalVisible(false);
      setNewLab({
        glucose_mg: '',
        insulin_u: '',
        hba1c: '',
        total_chol: '',
        hdl: '',
        ldl: '',
        triglycerides: '',
        uric_acid: '',
        tsh: '',
        vitamin_d: '',
      });
      fetchLabs();
      Alert.alert('SINCRONIZACIÓN EXITOSA', 'Telemetría bioquímica guardada.');
    } catch (error: any) {
      Alert.alert('FALLO DE VÍNCULO', error.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.neon} />
        <Text style={{ color: COLORS.neon, fontFamily: FONTS.space, fontSize: 12, letterSpacing: 3, marginTop: 15 }}>DESCIFRANDO BIOQUÍMICA...</Text>
      </View>
    );
  }

  const validGlucoseRecords = records.filter(
    (r) => typeof r.glucose_mg === 'number' && isFinite(r.glucose_mg) && r.glucose_mg > 0
  );

  const glucoseData = {
    labels: validGlucoseRecords.slice(0, 6).reverse().map((r) => {
      const d = r.exam_date ? new Date(r.exam_date) : null;
      return d && !isNaN(d.getTime()) ? d.toLocaleDateString('es-CL', { day: '2-digit', month: 'short' }) : '--';
    }),
    datasets: [{
      data: validGlucoseRecords.length > 0
        ? validGlucoseRecords.slice(0, 6).reverse().map((r) => r.glucose_mg!)
        : [0],
      color: () => COLORS.neon,
      strokeWidth: 2
    }]
  };

  return (
    <NeuralBackground>
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity 
            style={{ marginRight: 15 }} 
            onPress={() => {
              safeSelection();
              router.back();
            }}
          >
            <Ionicons name="chevron-back" size={28} color={COLORS.neon} />
          </TouchableOpacity>
          <Ionicons name="flask" size={32} color={COLORS.neon} style={{ marginRight: 10 }} />
          <View>
            <Text style={styles.headerTitle}>TERMINAL BIOQUÍMICO</Text>
            <Text style={styles.headerSub}>ANÁLISIS HISTÓRICO DEL SUJETO</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {/* Glucose Trend */}
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>TENDENCIA DE GLUCOSA (mg/dL)</Text>
            {validGlucoseRecords.length > 1 ? (
              <LineChart
                data={glucoseData}
                width={SCREEN_WIDTH - 60}
                height={160}
                chartConfig={chartConfig}
                bezier
                style={styles.chart}
              />
            ) : (
              <View style={styles.noDataCard}>
                <Text style={styles.noDataText}>MÍNIMO 2 REGISTROS REQUERIDOS PARA TELEMETRÍA</Text>
              </View>
            )}
          </View>

          {/* Latest Results Table */}
          <View style={styles.logSection}>
            <Text style={styles.sectionTitle}>ÚLTIMAS REVISIONES DE LABORATORIO</Text>
            {records.map((r) => (
              <View key={r.id} style={styles.labCard}>
                <View style={styles.labHeader}>
                  <Text style={styles.labDate}>{formatDate(r.exam_date).toUpperCase()}</Text>
                  <TouchableOpacity
                    onPress={() => {
                      safeImpact(HapticStyle.Medium);
                      Alert.alert('ELIMINAR REGISTRO', '¿Eliminar este análisis bioquímico?', [
                        { text: 'Cancelar', style: 'cancel' },
                        {
                          text: 'Eliminar',
                          style: 'destructive',
                          onPress: async () => {
                            await biochemicalService.delete(r.id);
                            fetchLabs();
                          },
                        },
                      ]);
                    }}
                  >
                    <Ionicons name="trash-outline" size={18} color={COLORS.crimson} />
                  </TouchableOpacity>
                </View>
                <View style={styles.labGrid}>
                  <LabItem label="GLUCOSA" value={r.glucose_mg} unit="mg/dL" evalInfo={labStatus(r.glucose_mg, LAB_RANGES.glucose)} />
                  <LabItem label="INSULINA" value={r.insulin_u} unit="µUI/mL" />
                  <LabItem label="HOMA-IR" value={r.homa_ir} unit="" evalInfo={labStatus(r.homa_ir, LAB_RANGES.homa_ir)} />
                  <LabItem label="HbA1c" value={r.hba1c} unit="%" evalInfo={labStatus(r.hba1c, LAB_RANGES.hba1c)} />
                  <LabItem label="COLESTEROL" value={r.total_chol} unit="mg/dL" evalInfo={labStatus(r.total_chol, LAB_RANGES.total_chol)} />
                  <LabItem label="HDL" value={r.hdl} unit="mg/dL" evalInfo={labStatus(r.hdl, patientSex === 'F' ? LAB_RANGES.hdl_f : LAB_RANGES.hdl_m)} />
                  <LabItem label="LDL" value={r.ldl} unit="mg/dL" evalInfo={labStatus(r.ldl, LAB_RANGES.ldl)} />
                  <LabItem label="TRIGLICÉRIDOS" value={r.triglycerides} unit="mg/dL" evalInfo={labStatus(r.triglycerides, LAB_RANGES.triglycerides)} />
                  <LabItem label="ÁC. ÚRICO" value={r.uric_acid} unit="mg/dL" evalInfo={labStatus(r.uric_acid, patientSex === 'F' ? LAB_RANGES.uric_acid_f : LAB_RANGES.uric_acid_m)} />
                  <LabItem label="TSH" value={r.tsh} unit="uUI/mL" evalInfo={labStatus(r.tsh, LAB_RANGES.tsh)} />
                  <LabItem label="VITAMINA D" value={r.vitamin_d} unit="ng/mL" evalInfo={labStatus(r.vitamin_d, LAB_RANGES.vitamin_d)} />
                </View>
              </View>
            ))}
          </View>
        </ScrollView>

        <TouchableOpacity 
          style={styles.fab}
          onPress={() => setModalVisible(true)}
        >
          <Ionicons name="add" size={32} color={COLORS.white} />
        </TouchableOpacity>

        <Modal
          animationType="fade"
          transparent={true}
          visible={modalVisible}
          onRequestClose={() => setModalVisible(false)}
        >
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
            <View style={styles.modalView}>
              <Text style={styles.modalTitle}>INGRESAR DATOS LAB</Text>
              
              <ScrollView contentContainerStyle={{ gap: 15 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <LabInput label="GLUCOSA (mg/dL)" value={newLab.glucose_mg} onChange={(v: string) => setNewLab({...newLab, glucose_mg: v})} />
                <LabInput label="INSULINA (µUI/mL)" value={newLab.insulin_u} onChange={(v: string) => setNewLab({...newLab, insulin_u: v})} />
                <LabInput label="HbA1c (%)" value={newLab.hba1c} onChange={(v: string) => setNewLab({...newLab, hba1c: v})} />
                <LabInput label="COL. TOTAL (mg/dL)" value={newLab.total_chol} onChange={(v: string) => setNewLab({...newLab, total_chol: v})} />
                <LabInput label="HDL (mg/dL)" value={newLab.hdl} onChange={(v: string) => setNewLab({...newLab, hdl: v})} />
                <LabInput label="LDL (mg/dL)" value={newLab.ldl} onChange={(v: string) => setNewLab({...newLab, ldl: v})} />
                <LabInput label="TRIGLICÉRIDOS (mg/dL)" value={newLab.triglycerides} onChange={(v: string) => setNewLab({...newLab, triglycerides: v})} />
                <LabInput label="ÁCIDO ÚRICO (mg/dL)" value={newLab.uric_acid} onChange={(v: string) => setNewLab({...newLab, uric_acid: v})} />
                <LabInput label="TSH (uUI/mL)" value={newLab.tsh} onChange={(v: string) => setNewLab({...newLab, tsh: v})} />
                <LabInput label="VITAMINA D (ng/mL)" value={newLab.vitamin_d} onChange={(v: string) => setNewLab({...newLab, vitamin_d: v})} />
              </ScrollView>

              <View style={styles.modalActions}>
                <TouchableOpacity 
                  style={[styles.modalButton, styles.cancelButton]} 
                  onPress={() => setModalVisible(false)}
                >
                  <Text style={styles.cancelButtonText}>ABORTAR</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[styles.modalButton, styles.saveButton]} 
                  onPress={handleAddLab}
                  disabled={saving}
                >
                  {saving ? <ActivityIndicator color={COLORS.bg} /> : <Text style={styles.saveButtonText}>SINCRONIZAR</Text>}
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </View>
    </NeuralBackground>
  );
}

function LabItem({ label, value, unit, evalInfo }: any) {
  return (
    <View style={styles.labItem}>
      <Text style={styles.labLabel}>{label}</Text>
      <Text style={styles.labValue}>{value ?? '—'} <Text style={styles.labUnit}>{unit}</Text></Text>
      {value != null && evalInfo && evalInfo.status !== '—' && (
        <Text style={{ fontSize: 10, fontWeight: '800', color: evalInfo.color }}>{evalInfo.status}</Text>
      )}
    </View>
  );
}

import CyberInput from '../../../../components/CyberInput';

function LabInput({ label, value, onChange }: any) {
  return (
    <CyberInput
      label={label}
      value={value}
      onChangeText={onChange}
      placeholder="0.0"
      keyboardType="numeric"
      color={COLORS.neon}
    />
  );
}

const chartConfig = {
  backgroundColor: COLORS.bg1,
  backgroundGradientFrom: COLORS.bg1,
  backgroundGradientTo: COLORS.bg1,
  decimalPlaces: 0,
  color: (opacity = 1) => `rgba(0, 255, 136, ${opacity})`,
  labelColor: (opacity = 1) => `rgba(128, 112, 112, ${opacity})`,
  style: { borderRadius: 0 },
  propsForDots: { r: "4", strokeWidth: "2", stroke: COLORS.bg }
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.bg },
  header: { 
    padding: 30, 
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
    borderBottomWidth: 1, 
    borderBottomColor: COLORS.bg4,
    backgroundColor: 'rgba(5, 5, 10, 0.9)'
  },
  headerTitle: { fontFamily: FONTS.horror, fontSize: 20, color: COLORS.white, letterSpacing: 2 },
  headerSub: { fontSize: 10, color: COLORS.neon, letterSpacing: 2, fontWeight: '900' },
  content: { padding: 20, paddingBottom: 100 },
  panel: { 
    backgroundColor: COLORS.bg1, 
    borderWidth: 1, 
    borderColor: COLORS.bg4, 
    borderRadius: RADIUS.md, 
    padding: 20, 
    marginBottom: 20,
    borderTopWidth: 3,
    borderTopColor: COLORS.neon,
  },
  panelTitle: { fontFamily: FONTS.space, fontSize: 12, color: COLORS.neon, marginBottom: 15, letterSpacing: 2 },
  chart: { marginVertical: 15 },
  noDataCard: { height: 120, justifyContent: 'center', alignItems: 'center', borderStyle: 'dashed', borderWidth: 2, borderColor: COLORS.dim },
  noDataText: { color: COLORS.muted, fontSize: 11, fontWeight: 'bold', letterSpacing: 1.5 },
  logSection: { gap: 20 },
  sectionTitle: { fontSize: 14, fontWeight: '900', color: COLORS.orange, letterSpacing: 2, fontFamily: FONTS.horror, marginBottom: 10 },
  labCard: { backgroundColor: COLORS.bg2, padding: 20, borderWidth: 2, borderColor: COLORS.dim, gap: 20, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 10 },
  labHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 2, borderBottomColor: COLORS.bg4, paddingBottom: 12 },
  labDate: { fontSize: 13, color: COLORS.neon, fontWeight: '900', letterSpacing: 1 },
  labGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 15 },
  labItem: { width: '45%', gap: 5 },
  labLabel: { fontSize: 10, color: COLORS.muted, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 1 },
  labValue: { fontSize: 18, color: COLORS.white, fontWeight: '900' },
  labUnit: { fontSize: 11, color: COLORS.muted, fontWeight: 'bold' },
  fab: {
    position: 'absolute',
    bottom: 35,
    right: 35,
    width: 75,
    height: 75,
    borderRadius: 0,
    backgroundColor: COLORS.neon,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: COLORS.neon,
    shadowOpacity: 0.6,
    shadowRadius: 15,
    elevation: 10,
  },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.98)', justifyContent: 'center', alignItems: 'center', padding: 25 },
  modalView: { width: '100%', maxWidth: 450, backgroundColor: COLORS.bg1, borderWidth: 3, borderColor: COLORS.neon, padding: 35, gap: 25, shadowColor: COLORS.neon, shadowOpacity: 0.5, shadowRadius: 30 },
  modalTitle: { fontSize: 32, fontFamily: FONTS.horror, color: COLORS.white, textAlign: 'center', letterSpacing: 3 },
  inputContainer: { gap: 10 },
  label: { fontSize: 11, fontWeight: '900', color: COLORS.bone, letterSpacing: 2, textTransform: 'uppercase' },
  input: { backgroundColor: '#000', borderWidth: 2, borderColor: COLORS.dim, padding: 18, color: COLORS.white, fontSize: 18, fontWeight: 'bold', fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' },
  modalActions: { flexDirection: 'row', gap: 20, marginTop: 15 },
  modalButton: { flex: 1, height: 65, justifyContent: 'center', alignItems: 'center', borderWidth: 2 },
  cancelButton: { borderColor: COLORS.crimson, backgroundColor: 'rgba(255,0,60,0.05)' },
  saveButton: { borderColor: COLORS.neon, backgroundColor: 'rgba(0,255,159,0.05)' },
  cancelButtonText: { color: COLORS.crimson, fontWeight: '900', fontSize: 16, letterSpacing: 2, fontFamily: FONTS.horror },
  saveButtonText: { color: COLORS.neon, fontFamily: FONTS.horror, fontSize: 22, letterSpacing: 2 },
});

import { useState, useEffect, useCallback } from 'react';
import { Alert } from 'react-native';
import { RecordFormData, CalculationResult, AIAnalysis, Patient, ClinicalRecord } from '../types';
import { calculateAll } from '../lib/calculations';
import { analyzeWithGemini } from '../lib/ai';
import { patientService, recordService, biochemicalService, computeAgeFromBirthDate } from '../lib/supabase';
import { dataPortability } from '../lib/data';
import { useAuthStore } from '../store/authStore';
import { usePatientStore } from '../store/patientStore';

export function useCalculatorCore(patientId?: string) {
  const { session } = useAuthStore();
  const { guestRecords } = usePatientStore();

  const [form, setForm] = useState<Partial<RecordFormData>>({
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

  const [patient, setPatient] = useState<Partial<Patient>>({
    full_name: '',
    age: 0, sex: 'M', insurance: 'FONASA',
  });

  const [results, setResults] = useState<CalculationResult | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<AIAnalysis | null>(null);
  const [globalHistory, setGlobalHistory] = useState<ClinicalRecord[]>([]);
  const [searchHistory, setSearchHistory] = useState('');

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'scanner' | 'anamnesis' | 'macros' | 'sports' | 'clinical' | 'ai' | 'history' | 'tables'>('scanner');

  // Load Patient Profile
  useEffect(() => {
    if (patientId) {
      const fetchData = async () => {
        const pRes = await patientService.getById(patientId);
        if (pRes.data) {
          const computedAge = pRes.data.birth_date
            ? computeAgeFromBirthDate(pRes.data.birth_date) ?? pRes.data.age
            : pRes.data.age;
          setPatient({ ...pRes.data, age: computedAge } as Patient);
        }
      };
      fetchData();
    }
  }, [patientId]);

  // Recalculate Results automatically
  useEffect(() => {
    const calc = calculateAll(form, patient.age || 0, (patient.sex || '') as any);
    setResults(calc);
  }, [form, patient.age, patient.sex]);

  // Fetch History from Local Persistence
  const fetchGlobalHistory = useCallback(async () => {
    try {
      if (patientId) {
        const { data, error } = await recordService.getByPatient(patientId, 50);
        if (error) throw error;
        let filtered = data || [];
        if (searchHistory.trim()) {
          const q = searchHistory.trim().toLowerCase();
          filtered = filtered.filter((r: any) => {
            const name = r.patients?.full_name?.toLowerCase() || '';
            const dateStr = r.record_date ? new Date(r.record_date).toLocaleDateString('es-CL').toLowerCase() : '';
            return name.includes(q) || dateStr.includes(q);
          });
        }
        setGlobalHistory(filtered as any);
      } else {
        const { data, error } = await recordService.getByUser(session?.user?.id, searchHistory);
        if (error) throw error;
        setGlobalHistory((data as any) || []);
      }
    } catch (error) {
      console.error('Error fetching history:', error);
    }
  }, [patientId, searchHistory, session?.user?.id]);

  useEffect(() => {
    fetchGlobalHistory();
  }, [fetchGlobalHistory, guestRecords]);

  const buildRecordData = (): Partial<ClinicalRecord> => {
    const val = (v: any) => {
      if (v === null || v === undefined || String(v).trim() === '') return undefined;
      const n = parseFloat(String(v).trim().replace(',', '.'));
      return isNaN(n) || !isFinite(n) ? undefined : n;
    };
    const intVal = (v: any) => {
      if (v === null || v === undefined || String(v).trim() === '') return undefined;
      const n = parseInt(String(v).trim(), 10);
      return isNaN(n) ? undefined : n;
    };
    return {
      record_date: new Date().toISOString(),
      weight_kg: val(form.weight_kg),
      height_cm: val(form.height_cm),
      waist_cm: val(form.waist_cm),
      hip_cm: val(form.hip_cm),
      fold_triceps: val(form.fold_triceps),
      fold_subscapular: val(form.fold_subscapular),
      fold_supraspinal: val(form.fold_supraspinal),
      fold_abdominal: val(form.fold_abdominal),
      fold_calf: val(form.fold_calf),
      bmi: results?.bmi ?? undefined,
      bmi_status: results?.bmiStatus ?? undefined,
      ideal_weight: results?.idealWeight ?? undefined,
      fat_percent: results?.fatPercent ?? undefined,
      fat_mass_kg: results?.fatMassKg ?? undefined,
      lean_mass_kg: results?.leanMassKg ?? undefined,
      ict: results?.ict ?? undefined,
      cv_risk: results?.cvRisk ?? undefined,
      systolic_bp: val(form.systolic_bp),
      diastolic_bp: val(form.diastolic_bp),
      bp_status: results?.bpStatus ?? undefined,
      activity_factor: val(form.activity_factor),
      bmr_kcal: results?.bmr ?? undefined,
      tdee_kcal: results?.tdee ?? undefined,
      water_liters: results?.waterLiters ?? undefined,
      macro_prot_pct: val(form.macro_prot_pct),
      macro_cho_pct: val(form.macro_cho_pct),
      macro_fat_pct: val(form.macro_fat_pct),
      creatinine: val(form.creatinine),
      gfr: results?.gfr ?? undefined,
      kdigo_stage: results?.kdigoStage ?? undefined,
      pathologies: form.pathologies?.map((s) => s.trim()).filter(Boolean),
      allergies: form.allergies?.map((s) => s.trim()).filter(Boolean),
      diet_type: form.diet_type || undefined,
      liquid_intake: form.liquid_intake || undefined,
      digestion_status: form.digestion_status || undefined,
      observations: form.observations || undefined,
      somatotype: results?.somatotype ?? undefined,
      muscle_mass_kg: val(form.muscle_mass_kg) ?? results?.leanMassKg ?? undefined,
      grip_strength_kg: val(form.grip_strength_kg),
      calf_circumference_cm: val(form.calf_circumference_cm),
      knee_height_cm: val(form.knee_height_cm),
      usual_weight_kg: val(form.usual_weight_kg),
      weight_loss_weeks: intVal(form.weight_loss_weeks),
      mna_score: form.mna_score,
      vgs_status: form.vgs_status,
      professional_indications: form.professional_indications || undefined,
      ...(aiAnalysis
        ? {
            ai_analysis: JSON.stringify(aiAnalysis),
            ai_generated_at: new Date().toISOString(),
          }
        : {}),
    };
  };

  const loadRecordIntoForm = useCallback((rec: any) => {
    const str = (v: unknown) => (v !== null && v !== undefined ? String(v) : '');
    setForm((prev) => ({
      ...prev,
      weight_kg: str(rec.weight_kg),
      height_cm: str(rec.height_cm),
      waist_cm: str(rec.waist_cm),
      hip_cm: str(rec.hip_cm),
      systolic_bp: str(rec.systolic_bp),
      diastolic_bp: str(rec.diastolic_bp),
      activity_factor: rec.activity_factor != null ? String(rec.activity_factor) : '1.2',
      macro_prot_pct: rec.macro_prot_pct != null ? String(rec.macro_prot_pct) : '20',
      macro_cho_pct: rec.macro_cho_pct != null ? String(rec.macro_cho_pct) : '50',
      macro_fat_pct: rec.macro_fat_pct != null ? String(rec.macro_fat_pct) : '30',
      fold_triceps: str(rec.fold_triceps),
      fold_subscapular: str(rec.fold_subscapular),
      fold_supraspinal: str(rec.fold_supraspinal),
      fold_abdominal: str(rec.fold_abdominal),
      fold_calf: str(rec.fold_calf),
      creatinine: str(rec.creatinine),
      knee_height_cm: str(rec.knee_height_cm),
      usual_weight_kg: str(rec.usual_weight_kg),
      weight_loss_weeks: str(rec.weight_loss_weeks),
      grip_strength_kg: str(rec.grip_strength_kg),
      calf_circumference_cm: str(rec.calf_circumference_cm),
      muscle_mass_kg: str(rec.muscle_mass_kg),
      observations: rec.observations || '',
      diet_type: rec.diet_type || 'Omnívora',
      liquid_intake: rec.liquid_intake || '1 a 2 Litros',
      digestion_status: rec.digestion_status || 'Normal',
      pathologies: Array.isArray(rec.pathologies) ? rec.pathologies : [],
      allergies: Array.isArray(rec.allergies) ? rec.allergies : [],
      mna_score: rec.mna_score,
      vgs_status: rec.vgs_status,
      professional_indications: rec.professional_indications || '',
    }));

    if (rec.patients && rec.patients.full_name) {
      setPatient((prev) => ({
        ...prev,
        id: rec.patient_id || prev.id,
        full_name: rec.patients.full_name,
        age: rec.patients.age ?? prev.age,
        sex: rec.patients.sex ?? prev.sex,
        insurance: rec.patients.insurance ?? prev.insurance,
      }));
    }

    if (rec.ai_analysis) {
      try {
        const parsed = JSON.parse(rec.ai_analysis);
        if (parsed && typeof parsed === 'object' && parsed.summary) {
          setAiAnalysis(parsed);
        }
      } catch {
        // Plain-text legacy AI summary; leave aiAnalysis unchanged
      }
    }

    setActiveTab('scanner');
  }, []);

  const handleAINeuralDissection = async () => {
    if (!form.weight_kg || !form.height_cm || !patient.full_name || !patient.age) {
      Alert.alert('FALLO BIOMÉTRICO', 'Identidad, Edad, Peso y Talla son obligatorios para la disección neural.');
      return;
    }
    setLoading(true);
    try {
      const recordData = buildRecordData();
      const targetId = patientId || patient.id;
      if (targetId) {
        const { data: labs } = await biochemicalService.getByPatient(targetId);
        const latestLab = labs?.[0];
        if (latestLab) {
          if (latestLab.glucose_mg != null) recordData.glucose_mg = latestLab.glucose_mg;
          if (latestLab.hba1c != null) recordData.hba1c = latestLab.hba1c;
          if (latestLab.total_chol != null) recordData.total_chol = latestLab.total_chol;
          if (latestLab.hdl != null) recordData.hdl = latestLab.hdl;
          if (latestLab.ldl != null) recordData.ldl = latestLab.ldl;
          if (latestLab.triglycerides != null) recordData.triglycerides = latestLab.triglycerides;
          if (latestLab.hemoglobin != null) recordData.hemoglobin = latestLab.hemoglobin;
          if (latestLab.albumin != null) recordData.albumin = latestLab.albumin;
          if (latestLab.creatinine != null && recordData.creatinine == null) {
            recordData.creatinine = latestLab.creatinine;
          }
        }
      }
      const analysis = await analyzeWithGemini(patient, recordData, results!);
      setAiAnalysis(analysis);
      setActiveTab('ai');
    } catch (error: any) {
      console.error('AI Failure:', error);
      const isTimeout = error.message?.includes('aborted') || error.message?.includes('timeout');
      const isNetwork = error.message?.includes('Network') || error.message?.includes('Failed to fetch');

      let errMsg = 'Interferencia estática en el enlace neuronal.';
      if (isTimeout) errMsg = 'TIMEOUT: La IA superó los 15s de respuesta. Enlace cortado.';
      else if (isNetwork) errMsg = 'FALLO DE RED: Servidores inaccesibles en este cuadrante.';

      Alert.alert('FALLO DE VÍNCULO NEURAL', errMsg);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!results) return;
    if (!patient.full_name || !patient.age) {
      Alert.alert('IDENTIDAD REQUERIDA', 'Debe ingresar Nombre y Edad para procesar el expediente.');
      return;
    }

    const recordData = buildRecordData();
    const userId = session?.user?.id || 'local-user';

    setSaving(true);
    try {
      let pId = patientId || patient.id;
      if (!pId) {
        const { data: newPatient, error: pError } = await patientService.create({
          full_name: patient.full_name,
          age: patient.age,
          sex: (patient.sex as any) || 'M',
          insurance: patient.insurance || 'FONASA',
          user_id: userId,
        });
        if (pError) throw pError;
        pId = newPatient.id;
        setPatient((prev) => ({ ...prev, id: pId }));
      }

      const { error } = await recordService.create({
        ...recordData,
        patient_id: pId,
        user_id: userId,
      });

      if (error) throw error;

      Alert.alert('SINCRONIZACIÓN EXITOSA', 'Dossier biométrico persistido en el almacenamiento local.');
      setActiveTab('history');
      await fetchGlobalHistory();
    } catch (error: any) {
      console.error('Save Error:', error);
      Alert.alert('FALLO DE NÚCLEO', error.message || 'No se pudo guardar el expediente.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportData = async () => {
    try {
      if (globalHistory.length === 0) {
        Alert.alert('VACÍO', 'No hay registros para exportar.');
        return;
      }
      await dataPortability.exportRecordsCSV(globalHistory);
      Alert.alert('EXTRACCIÓN COMPLETA', 'Registros clínicos exportados en formato CSV.');
    } catch (e: any) {
      Alert.alert('ERROR', e.message || 'Error al exportar registros.');
    }
  };

  return {
    form, setForm,
    patient, setPatient,
    results, setResults,
    aiAnalysis, setAiAnalysis,
    globalHistory, searchHistory, setSearchHistory, fetchGlobalHistory,
    guestRecords,
    session,
    loading, saving,
    activeTab, setActiveTab,
    buildRecordData,
    handleSave, handleAINeuralDissection, handleExportData, loadRecordIntoForm,
  };
}

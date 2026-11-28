// lib/supabase.ts — Local Offline Persistence Layer (Zustand + AsyncStorage)
import { usePatientStore } from '../store/patientStore';
import { useAuthStore } from '../store/authStore';
import {
  Patient,
  ClinicalRecord,
  MealPlan,
  BiochemicalRecord,
  LifestyleRecord,
  AIInteractionLog,
} from '@/types';

export function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function computeAgeFromBirthDate(birthDate?: string): number | undefined {
  if (!birthDate) return undefined;
  const trimmed = birthDate.trim();
  if (!trimmed) return undefined;

  let parsed: Date | null = null;
  const isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(trimmed);
  const dmyMatch = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(trimmed);

  if (isoMatch) {
    parsed = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
  } else if (dmyMatch) {
    parsed = new Date(Number(dmyMatch[3]), Number(dmyMatch[2]) - 1, Number(dmyMatch[1]));
  } else {
    const fallback = new Date(trimmed);
    if (!isNaN(fallback.getTime())) parsed = fallback;
  }

  if (!parsed || isNaN(parsed.getTime())) return undefined;
  const today = new Date();
  let age = today.getFullYear() - parsed.getFullYear();
  const m = today.getMonth() - parsed.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < parsed.getDate())) {
    age--;
  }
  return age >= 0 && age <= 130 ? age : undefined;
}

function getSortTimestamp(item: { record_date?: string; exam_date?: string; recorded_at?: string; created_at?: string }): number {
  const raw = item.record_date || item.exam_date || item.recorded_at || item.created_at;
  if (!raw) return 0;
  const ts = new Date(raw).getTime();
  return isNaN(ts) ? 0 : ts;
}

const getActiveSession = () => {
  const { isAuthenticated, session } = useAuthStore.getState();
  if (session) return session;
  if (isAuthenticated) return { user: { id: 'local-user' } };
  return null;
};

// Local compatibility mock for any legacy supabase.* calls
const mockChain: any = {
  select: () => mockChain,
  eq: () => mockChain,
  order: () => mockChain,
  limit: () => mockChain,
  single: async () => ({ data: null, error: null }),
  insert: () => mockChain,
  update: () => mockChain,
  delete: () => mockChain,
  upsert: () => mockChain,
  not: () => mockChain,
  ilike: () => mockChain,
  then: (resolve: any) => resolve({ data: [], error: null }),
};

export const supabase = {
  auth: {
    signInWithPassword: async () => ({ data: { session: getActiveSession() }, error: null as any }),
    signUp: async () => ({ data: { user: getActiveSession()?.user ?? null }, error: null as any }),
    signInWithOAuth: async () => ({ data: { url: '' }, error: null as any }),
    setSession: async (session: any) => ({ data: { session }, error: null as any }),
    signOut: async () => {
      useAuthStore.getState().logout();
      return { error: null };
    },
    getSession: async () => ({ data: { session: getActiveSession() }, error: null as any }),
    getUser: async () => ({ data: { user: getActiveSession()?.user ?? null }, error: null as any }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  },
  from: () => mockChain,
  rpc: async () => ({ data: [], error: null }),
};

// ── Auth helpers ───────────────────────────────────────────
export const authService = {
  async signIn() { return { data: {}, error: null }; },
  async signUp() { return { data: {}, error: null }; },
  async signOut() {
    useAuthStore.getState().logout();
    return { error: null };
  },
  async getSession() { return { data: { session: getActiveSession() }, error: null }; },
  async getProfile() { return { data: { full_name: 'Camila Olivares Arce' }, error: null }; },
  async syncProfile() { return { data: { full_name: 'Camila Olivares Arce' }, error: null }; },
  async updateProfile() { return { error: null }; },
};

// ── Patient helpers ────────────────────────────────────────
export const patientService = {
  async getAll(_userId?: string, searchQuery?: string) {
    const patients = usePatientStore.getState().patients || [];
    const q = searchQuery?.trim().toLowerCase();
    if (!q) return { data: patients, error: null };
    const filtered = patients.filter((p) =>
      p.full_name?.toLowerCase().includes(q) ||
      p.rut?.toLowerCase().includes(q) ||
      p.commune?.toLowerCase().includes(q) ||
      p.insurance?.toLowerCase().includes(q)
    );
    return { data: filtered, error: null };
  },
  async getById(id: string) {
    const patients = usePatientStore.getState().patients || [];
    return { data: patients.find((p) => p.id === id) || null, error: null };
  },
  async create(data: Partial<Patient>) {
    const now = new Date().toISOString();
    const computedAge =
      typeof data.age === 'number' && data.age > 0
        ? data.age
        : computeAgeFromBirthDate(data.birth_date) ?? 0;

    const newPatient: Patient = {
      ...(data as Patient),
      id: data.id || makeId(),
      age: computedAge,
      insurance: data.insurance || 'FONASA',
      is_active: data.is_active ?? true,
      created_at: data.created_at || now,
      updated_at: now,
    };
    usePatientStore.getState().addPatient(newPatient);
    return { data: newPatient, error: null };
  },
  async update(id: string, data: Partial<Patient>) {
    const updates = { ...data, updated_at: new Date().toISOString() };
    usePatientStore.getState().updatePatient(id, updates);
    const updated = (usePatientStore.getState().patients || []).find((p) => p.id === id) || updates;
    return { data: updated, error: null };
  },
  async softDelete(id: string) {
    usePatientStore.getState().removePatient(id);
    return { error: null };
  },
  async getSummary() {
    const patients = usePatientStore.getState().patients || [];
    return { data: { total: patients.length }, error: null };
  },
};

// ── Clinical Record helpers ────────────────────────────────
export const recordService = {
  async getByPatient(patientId: string, limit?: number) {
    const { guestRecords, patients } = usePatientStore.getState();
    const patient = (patients || []).find((p) => p.id === patientId);
    const sorted = (guestRecords || [])
      .filter((r) => r.patient_id === patientId)
      .sort((a, b) => getSortTimestamp(b) - getSortTimestamp(a))
      .map((r) => ({
        ...r,
        patients: (r as any).patients || patient || { full_name: 'Sujeto' },
      }));
    return { data: limit ? sorted.slice(0, limit) : sorted, error: null };
  },
  async getByUser(_userId?: string, searchQuery?: string) {
    const { guestRecords, patients } = usePatientStore.getState();
    const q = searchQuery?.trim().toLowerCase();

    const populated = (guestRecords || [])
      .map((r) => {
        const matchedPatient = (patients || []).find((pat) => pat.id === r.patient_id);
        return {
          ...r,
          patients: matchedPatient || (r as any).patients || { full_name: 'Anónimo' },
        };
      })
      .sort((a, b) => getSortTimestamp(b) - getSortTimestamp(a));

    if (!q) return { data: populated, error: null };

    const filtered = populated.filter((r: any) => {
      const name = r.patients?.full_name?.toLowerCase() || '';
      const dateStr = r.record_date ? new Date(r.record_date).toLocaleDateString('es-CL').toLowerCase() : '';
      return name.includes(q) || dateStr.includes(q);
    });
    return { data: filtered, error: null };
  },
  async getById(id: string) {
    const { guestRecords } = usePatientStore.getState();
    const found = (guestRecords || []).find((r) => r.id === id) || null;
    return { data: found as any, error: null };
  },
  async getRecent() {
    const { guestRecords } = usePatientStore.getState();
    const sorted = [...(guestRecords || [])].sort((a, b) => getSortTimestamp(b) - getSortTimestamp(a));
    return { data: sorted, error: null };
  },
  async create(data: Partial<ClinicalRecord>) {
    const now = new Date().toISOString();
    const newRecord: ClinicalRecord = {
      ...(data as ClinicalRecord),
      id: data.id || makeId(),
      record_date: data.record_date || now,
      created_at: data.created_at || now,
    };
    usePatientStore.getState().addGuestRecord(newRecord);
    return { data: newRecord, error: null };
  },
  async update(id: string, data: Partial<ClinicalRecord>) {
    usePatientStore.getState().updateRecord(id, data);
    return { data: { id, ...data }, error: null };
  },
  async delete(id: string) {
    usePatientStore.getState().removeRecord(id);
    return { error: null };
  },
  async getBMITrend(patientId: string) {
    const { guestRecords } = usePatientStore.getState();
    const trend = (guestRecords || [])
      .filter((r) => r.patient_id === patientId && (r.bmi != null || r.weight_kg != null))
      .sort((a, b) => getSortTimestamp(a) - getSortTimestamp(b))
      .map((r) => ({
        record_date: r.record_date || r.created_at,
        bmi: r.bmi,
        weight_kg: r.weight_kg,
      }));
    return { data: trend, error: null };
  },
};

// ── Meal Plan helpers ──────────────────────────────────────
export const mealPlanService = {
  async getByPatient(patientId?: string) {
    const { mealPlans } = usePatientStore.getState();
    const list = (mealPlans || [])
      .filter((p) => !patientId || p.patient_id === patientId)
      .sort((a, b) => getSortTimestamp(b) - getSortTimestamp(a));
    return { data: list, error: null };
  },
  async create(data: Partial<MealPlan>) {
    const now = new Date().toISOString();
    const newPlan: MealPlan = {
      ...(data as MealPlan),
      id: data.id || makeId(),
      created_at: data.created_at || now,
    };
    usePatientStore.getState().addMealPlan(newPlan);
    return { data: newPlan, error: null };
  },
  async update(id: string, data: Partial<MealPlan>) {
    usePatientStore.getState().updateMealPlan(id, data);
    return { error: null };
  },
  async delete(id: string) {
    usePatientStore.getState().removeMealPlan(id);
    return { error: null };
  },
};

// ── Biochemical helpers ──────────────────────────────────
export const biochemicalService = {
  async getByPatient(patientId?: string) {
    const { biochemicalRecords } = usePatientStore.getState();
    const list = (biochemicalRecords || [])
      .filter((b) => !patientId || b.patient_id === patientId)
      .sort((a, b) => getSortTimestamp(b) - getSortTimestamp(a));
    return { data: list, error: null };
  },
  async create(data: Partial<BiochemicalRecord>) {
    const now = new Date().toISOString();
    const newRecord: BiochemicalRecord = {
      ...(data as BiochemicalRecord),
      id: data.id || makeId(),
      exam_date: data.exam_date || now,
      created_at: data.created_at || now,
    };
    usePatientStore.getState().addBiochemicalRecord(newRecord);
    return { data: newRecord, error: null };
  },
  async delete(id: string) {
    usePatientStore.getState().removeBiochemicalRecord(id);
    return { error: null };
  },
};

// ── Lifestyle helpers ────────────────────────────────────
export const lifestyleService = {
  async getByPatient(patientId?: string) {
    const { lifestyleRecords } = usePatientStore.getState();
    const list = (lifestyleRecords || [])
      .filter((l) => !patientId || l.patient_id === patientId)
      .sort((a, b) => getSortTimestamp(b) - getSortTimestamp(a));
    return { data: list, error: null };
  },
  async create(data: Partial<LifestyleRecord>) {
    const now = new Date().toISOString();
    const newRecord: LifestyleRecord = {
      ...(data as LifestyleRecord),
      id: data.id || makeId(),
      recorded_at: data.recorded_at || now,
      created_at: data.created_at || now,
    };
    usePatientStore.getState().addLifestyleRecord(newRecord);
    return { data: newRecord, error: null };
  },
  async delete(id: string) {
    usePatientStore.getState().removeLifestyleRecord(id);
    return { error: null };
  },
};

// ── AI Interaction log ─────────────────────────────────────
export const aiService = {
  async log(data: Partial<AIInteractionLog>) {
    const now = new Date().toISOString();
    const entry: AIInteractionLog = {
      ...(data as AIInteractionLog),
      id: data.id || makeId(),
      created_at: data.created_at || now,
    };
    usePatientStore.getState().addAILog(entry);
    return { error: null };
  },
  async getHistory(patientId?: string) {
    const { aiLogs } = usePatientStore.getState();
    const list = (aiLogs || []).filter((l) => !patientId || l.patient_id === patientId);
    return { data: list, error: null };
  },
};

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Patient,
  ClinicalRecord,
  MealPlan,
  BiochemicalRecord,
  LifestyleRecord,
  AIInteractionLog,
} from '@/types';

interface PatientState {
  patients: Patient[];
  guestRecords: ClinicalRecord[];
  mealPlans: MealPlan[];
  biochemicalRecords: BiochemicalRecord[];
  lifestyleRecords: LifestyleRecord[];
  aiLogs: AIInteractionLog[];
  selectedPatient: Patient | null;
  selectedRecord: ClinicalRecord | null;

  setPatients: (p: Patient[]) => void;
  setGuestRecords: (r: ClinicalRecord[]) => void;
  addGuestRecord: (r: ClinicalRecord) => void;
  updateRecord: (id: string, updates: Partial<ClinicalRecord>) => void;
  removeRecord: (id: string) => void;

  setSelectedPatient: (p: Patient | null) => void;
  setSelectedRecord: (r: ClinicalRecord | null) => void;
  addPatient: (p: Patient) => void;
  updatePatient: (id: string, updates: Partial<Patient>) => void;
  removePatient: (id: string) => void;

  addMealPlan: (plan: MealPlan) => void;
  updateMealPlan: (id: string, updates: Partial<MealPlan>) => void;
  removeMealPlan: (id: string) => void;

  addBiochemicalRecord: (record: BiochemicalRecord) => void;
  removeBiochemicalRecord: (id: string) => void;

  addLifestyleRecord: (record: LifestyleRecord) => void;
  removeLifestyleRecord: (id: string) => void;

  addAILog: (log: AIInteractionLog) => void;

  restoreBackup: (
    payload: {
      patients?: Patient[];
      guestRecords?: ClinicalRecord[];
      mealPlans?: MealPlan[];
      biochemicalRecords?: BiochemicalRecord[];
      lifestyleRecords?: LifestyleRecord[];
    },
    mode?: 'merge' | 'replace'
  ) => { patients: number; records: number; mealPlans: number; labs: number; lifestyle: number };
}

export const usePatientStore = create<PatientState>()(
  persist(
    (set) => ({
      patients: [],
      guestRecords: [],
      mealPlans: [],
      biochemicalRecords: [],
      lifestyleRecords: [],
      aiLogs: [],
      selectedPatient: null,
      selectedRecord: null,

      setPatients: (patients) => set({ patients }),
      setGuestRecords: (guestRecords) => set({ guestRecords }),
      addGuestRecord: (r) =>
        set((state) => ({ guestRecords: [r, ...(state.guestRecords || [])] })),
      updateRecord: (id, updates) =>
        set((state) => ({
          guestRecords: (state.guestRecords || []).map((r) =>
            r.id === id ? { ...r, ...updates } : r
          ),
        })),
      removeRecord: (id) =>
        set((state) => ({
          guestRecords: (state.guestRecords || []).filter((r) => r.id !== id),
        })),

      setSelectedPatient: (p) => set({ selectedPatient: p }),
      setSelectedRecord: (r) => set({ selectedRecord: r }),
      addPatient: (p) =>
        set((state) => ({ patients: [p, ...(state.patients || [])] })),
      updatePatient: (id, updates) =>
        set((state) => ({
          patients: (state.patients || []).map((p) =>
            p.id === id ? { ...p, ...updates } : p
          ),
        })),
      removePatient: (id) =>
        set((state) => ({
          patients: (state.patients || []).filter((p) => p.id !== id),
          guestRecords: (state.guestRecords || []).filter((r) => r.patient_id !== id),
          mealPlans: (state.mealPlans || []).filter((m) => m.patient_id !== id),
          biochemicalRecords: (state.biochemicalRecords || []).filter((b) => b.patient_id !== id),
          lifestyleRecords: (state.lifestyleRecords || []).filter((l) => l.patient_id !== id),
        })),

      addMealPlan: (plan) =>
        set((state) => ({ mealPlans: [plan, ...(state.mealPlans || [])] })),
      updateMealPlan: (id, updates) =>
        set((state) => ({
          mealPlans: (state.mealPlans || []).map((m) =>
            m.id === id ? { ...m, ...updates } : m
          ),
        })),
      removeMealPlan: (id) =>
        set((state) => ({
          mealPlans: (state.mealPlans || []).filter((m) => m.id !== id),
        })),

      addBiochemicalRecord: (record) =>
        set((state) => ({
          biochemicalRecords: [record, ...(state.biochemicalRecords || [])],
        })),
      removeBiochemicalRecord: (id) =>
        set((state) => ({
          biochemicalRecords: (state.biochemicalRecords || []).filter((b) => b.id !== id),
        })),

      addLifestyleRecord: (record) =>
        set((state) => ({
          lifestyleRecords: [record, ...(state.lifestyleRecords || [])],
        })),
      removeLifestyleRecord: (id) =>
        set((state) => ({
          lifestyleRecords: (state.lifestyleRecords || []).filter((l) => l.id !== id),
        })),

      addAILog: (log) =>
        set((state) => ({ aiLogs: [log, ...(state.aiLogs || [])].slice(0, 200) })),

      restoreBackup: (payload, mode = 'merge') => {
        const mergeById = <T extends { id?: string }>(existing: T[], incoming: T[] = []): { list: T[]; added: number } => {
          if (mode === 'replace') {
            return { list: incoming, added: incoming.length };
          }
          const seen = new Set(existing.map((item) => item.id).filter(Boolean));
          const toAdd: T[] = [];
          for (const item of incoming) {
            if (!item || (item.id && seen.has(item.id))) continue;
            if (item.id) seen.add(item.id);
            toAdd.push(item);
          }
          return { list: [...toAdd, ...existing], added: toAdd.length };
        };

        let counts = { patients: 0, records: 0, mealPlans: 0, labs: 0, lifestyle: 0 };
        set((state) => {
          const pRes = mergeById(state.patients || [], payload.patients || []);
          const rRes = mergeById(state.guestRecords || [], payload.guestRecords || []);
          const mRes = mergeById(state.mealPlans || [], payload.mealPlans || []);
          const bRes = mergeById(state.biochemicalRecords || [], payload.biochemicalRecords || []);
          const lRes = mergeById(state.lifestyleRecords || [], payload.lifestyleRecords || []);
          counts = {
            patients: pRes.added,
            records: rRes.added,
            mealPlans: mRes.added,
            labs: bRes.added,
            lifestyle: lRes.added,
          };
          return {
            patients: pRes.list,
            guestRecords: rRes.list,
            mealPlans: mRes.list,
            biochemicalRecords: bRes.list,
            lifestyleRecords: lRes.list,
          };
        });
        return counts;
      },
    }),
    {
      name: 'patient-storage',
      storage: createJSONStorage(() => AsyncStorage),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState as Partial<PatientState>) || {};
        return {
          ...currentState,
          ...persisted,
          patients: persisted.patients ?? [],
          guestRecords: persisted.guestRecords ?? [],
          mealPlans: persisted.mealPlans ?? [],
          biochemicalRecords: persisted.biochemicalRecords ?? [],
          lifestyleRecords: persisted.lifestyleRecords ?? [],
          aiLogs: persisted.aiLogs ?? [],
        };
      },
    }
  )
);

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const DEFAULT_GROQ_MODEL = 'llama-3.3-70b-versatile';

interface SettingsState {
  groqApiKey: string | null;
  groqModel: string;
  setGroqApiKey: (key: string | null) => void;
  setGroqModel: (model: string) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      groqApiKey: null,
      groqModel: DEFAULT_GROQ_MODEL,
      setGroqApiKey: (key) => set({ groqApiKey: key }),
      setGroqModel: (model) => set({ groqModel: model || DEFAULT_GROQ_MODEL }),
    }),
    {
      name: 'settings-storage',
      storage: createJSONStorage(() => AsyncStorage),
      merge: (persistedState, currentState) => {
        const persisted = (persistedState as Partial<SettingsState>) || {};
        const model =
          !persisted.groqModel || persisted.groqModel === 'llama-3.1-70b-versatile'
            ? DEFAULT_GROQ_MODEL
            : persisted.groqModel;
        return {
          ...currentState,
          ...persisted,
          groqModel: model,
        };
      },
    }
  )
);

import { create } from 'zustand';
import { chatApi } from '../api/chatApi';

export type LlmProvider = 'groq' | 'gemini' | 'openrouter' | 'openai';

export const LLM_PROVIDER_OPTIONS: Array<{
  id: LlmProvider;
  label: string;
  defaultModel: string;
  placeholder: string;
}> = [
  { id: 'groq', label: 'Groq', defaultModel: 'openai/gpt-oss-120b', placeholder: 'gsk_...' },
  { id: 'gemini', label: 'Gemini', defaultModel: 'gemini-3.1-flash-lite', placeholder: 'AIza...' },
  { id: 'openrouter', label: 'OpenRouter', defaultModel: 'openrouter/free', placeholder: 'sk-or-...' },
  { id: 'openai', label: 'OpenAI', defaultModel: 'gpt-4o-mini', placeholder: 'sk-...' },
];

const STORAGE_KEY = 'chess_coach_llm_config';

interface SavedLlmConfig {
  provider: LlmProvider;
  apiKey: string;
  model: string;
}

function loadSavedConfig(): SavedLlmConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { provider: 'groq', apiKey: '', model: '' };
    const parsed = JSON.parse(raw) as Partial<SavedLlmConfig>;
    const validProvider = LLM_PROVIDER_OPTIONS.some((p) => p.id === parsed.provider)
      ? (parsed.provider as LlmProvider)
      : 'groq';
    return {
      provider: validProvider,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      model: typeof parsed.model === 'string' ? parsed.model : '',
    };
  } catch {
    return { provider: 'groq', apiKey: '', model: '' };
  }
}

interface LlmStoreState extends SavedLlmConfig {
  serverConfigured: boolean | null; // null = not checked yet
  isSettingsOpen: boolean;
  checkServerStatus: () => Promise<void>;
  saveConfig: (config: SavedLlmConfig) => void;
  clearConfig: () => void;
  toggleSettings: () => void;
  setSettingsOpen: (open: boolean) => void;
}

const initial = loadSavedConfig();

export const useLlmStore = create<LlmStoreState>((set) => ({
  ...initial,
  serverConfigured: null,
  isSettingsOpen: false,

  checkServerStatus: async () => {
    try {
      const { serverConfigured } = await chatApi.getLlmStatus();
      set({ serverConfigured });
    } catch {
      set({ serverConfigured: false });
    }
  },

  saveConfig: (config) => {
    const cleaned: SavedLlmConfig = {
      provider: config.provider,
      apiKey: config.apiKey.trim(),
      model: config.model.trim(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
    set({ ...cleaned, isSettingsOpen: false });
  },

  clearConfig: () => {
    localStorage.removeItem(STORAGE_KEY);
    set({ provider: 'groq', apiKey: '', model: '' });
  },

  toggleSettings: () => set((s) => ({ isSettingsOpen: !s.isSettingsOpen })),
  setSettingsOpen: (open) => set({ isSettingsOpen: open }),
}));

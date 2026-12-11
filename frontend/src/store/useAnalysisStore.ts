import { create } from 'zustand';
import { isAxiosError } from 'axios';
import { EvaluationResult } from '../types';
import { analysisApi } from '../api/analysisApi';

export interface AnalysisState {
  // State
  analysesByFen: Record<string, EvaluationResult>;
  currentAnalysis: EvaluationResult | null;
  activeFen: string | null;
  isAnalyzing: boolean;
  error: string | null;

  // Actions
  analyzePosition: (fen: string, depth?: number) => Promise<void>;
  clearAnalysis: () => void;
}

export const useAnalysisStore = create<AnalysisState>((set, get) => ({
  analysesByFen: {},
  currentAnalysis: null,
  activeFen: null,
  isAnalyzing: false,
  error: null,

  analyzePosition: async (fen: string, depth = 18) => {
    // 1. O(1) client cache hit — skip backend call if FEN was already evaluated
    const cached = get().analysesByFen[fen];
    if (cached) {
      set({
        activeFen: fen,
        currentAnalysis: cached,
        isAnalyzing: false,
        error: null,
      });
      return;
    }

    // 2. Mark request active for this FEN before awaiting network I/O
    set({
      activeFen: fen,
      isAnalyzing: true,
      error: null,
    });

    try {
      const result = await analysisApi.analyzePosition(fen, depth);

      // 3. Always cache the result; only update visible UI state if user hasn't moved on
      set((state) => {
        const isCurrentTarget = state.activeFen === fen;
        return {
          analysesByFen: {
            ...state.analysesByFen,
            [fen]: result,
          },
          currentAnalysis: isCurrentTarget ? result : state.currentAnalysis,
          isAnalyzing: isCurrentTarget ? false : state.isAnalyzing,
        };
      });
    } catch (err: unknown) {
      const message = isAxiosError(err)
          ? err.response?.data?.message || err.message
          : 'Stockfish analysis failed';

      if (get().activeFen === fen) {
        set({
          isAnalyzing: false,
          error: message,
        });
      }
    }
  },

  clearAnalysis: () => {
    set({
      analysesByFen: {},
      currentAnalysis: null,
      activeFen: null,
      isAnalyzing: false,
      error: null,
    });
  },
}));
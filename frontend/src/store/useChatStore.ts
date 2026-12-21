import { create } from 'zustand';
import { isAxiosError } from 'axios';
import { ChatMessageDto } from '../types';
import { chatApi } from '../api/chatApi';

export interface ChatState {
  // State
  sessionId: string | null;
  activeGameId: string | null;
  messages: ChatMessageDto[];
  isLoadingHistory: boolean;
  isSending: boolean;
  error: string | null;

  // Actions
  initSessionForGame: (gameId: string) => Promise<void>;
  enterSandboxMode: () => void;
  sendMessage: (content: string, currentFen: string) => Promise<void>;
  clearError: () => void;
  resetChat: () => void;
}

export const useChatStore = create<ChatState>((set, get) => ({
  sessionId: null,
  activeGameId: null,
  messages: [],
  isLoadingHistory: false,
  isSending: false,
  error: null,

  initSessionForGame: async (gameId: string) => {
    const { activeGameId, sessionId } = get();
    if (activeGameId === gameId && sessionId) return;

    set({
      activeGameId: gameId,
      sessionId: null,
      messages: [],
      isLoadingHistory: true,
      error: null,
    });

    try {
      const session = await chatApi.getOrCreateSession(gameId);
      const history = await chatApi.getSessionMessages(session.id);

      // Guard against rapid game switches while requests were in flight
      if (get().activeGameId === gameId) {
        set({
          sessionId: session.id,
          messages: history,
          isLoadingHistory: false,
        });
      }
    } catch (err: unknown) {
      const message = isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Failed to load chat session';

      if (get().activeGameId === gameId) {
        set({
          isLoadingHistory: false,
          error: message,
        });
      }
    }
  },

  enterSandboxMode: () => {
    if (get().activeGameId === null && get().sessionId === null) return;
    set({
      sessionId: null,
      activeGameId: null,
      messages: [],
      isLoadingHistory: false,
      isSending: false,
      error: null,
    });
  },

  sendMessage: async (content: string, currentFen: string) => {
    const trimmed = content.trim();
    if (!trimmed || get().isSending) return;

    const { sessionId } = get();
    const optimisticUserMsg: ChatMessageDto = {
      id: `temp-${Date.now()}`,
      role: 'USER',
      content: trimmed,
      moveContextFen: currentFen,
      boardVariation: null,
      createdAt: new Date().toISOString(),
    };

    set((state) => ({
      messages: [...state.messages, optimisticUserMsg],
      isSending: true,
      error: null,
    }));

    try {
      if (sessionId) {
        // Persistent multi-turn session tied to a saved game
        const assistantReply = await chatApi.sendMessage(sessionId, {
          content: trimmed,
          moveContextFen: currentFen,
        });

        set((state) => ({
          messages: [...state.messages, assistantReply],
          isSending: false,
        }));
      } else {
        // Sandbox studio mode: hit /api/coach/explain directly without a saved gameId
        const explanation = await chatApi.explainPosition(currentFen, trimmed, 18);
        const pvMoves = explanation.principalVariation
          ? explanation.principalVariation.trim().split(/\s+/).slice(0, 8)
          : [];

        const sandboxReply: ChatMessageDto = {
          id: `coach-${Date.now()}`,
          role: 'ASSISTANT',
          content: explanation.explanation,
          moveContextFen: explanation.fen || currentFen,
          boardVariation: pvMoves.length > 0 ? JSON.stringify(pvMoves) : null,
          createdAt: new Date().toISOString(),
        };

        set((state) => ({
          messages: [...state.messages, sandboxReply],
          isSending: false,
        }));
      }
    } catch (err: unknown) {
      const message = isAxiosError(err)
        ? err.response?.data?.message || err.message
        : 'Coach request failed';

      set({
        isSending: false,
        error: message,
      });
    }
  },

  clearError: () => set({ error: null }),

  resetChat: () => {
    set({
      sessionId: null,
      activeGameId: null,
      messages: [],
      isLoadingHistory: false,
      isSending: false,
      error: null,
    });
  },
}));

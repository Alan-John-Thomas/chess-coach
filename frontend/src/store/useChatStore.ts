import { create } from 'zustand';
import axios, { isAxiosError } from 'axios';
import { ChatMessageDto } from '../types';
import { chatApi } from '../api/chatApi';
import { LLM_PROVIDER_OPTIONS, useLlmStore } from './useLlmStore';

function getActiveModelLabel(): string {
  const { provider, apiKey, model } = useLlmStore.getState();
  if (apiKey && apiKey.trim()) {
    if (model && model.trim()) return `${provider}/${model.trim()}`;
    const def = LLM_PROVIDER_OPTIONS.find((p) => p.id === provider)?.defaultModel;
    return def ? `${provider}/${def}` : provider;
  }
  return 'server';
}

let activeAbortController: AbortController | null = null;
let activeTempMessageId: string | null = null;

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
  retryMessage: (messageId: string, fallbackFen: string) => Promise<void>;
  cancelSending: () => void;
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

    const controller = new AbortController();
    const tempId = `temp-${Date.now()}`;
    activeAbortController = controller;
    activeTempMessageId = tempId;

    const { sessionId } = get();
    const optimisticUserMsg: ChatMessageDto = {
      id: tempId,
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
        const assistantReply = await chatApi.sendMessage(
          sessionId,
          {
            content: trimmed,
            moveContextFen: currentFen,
          },
          controller.signal
        );

        if (activeAbortController !== controller) return;
        activeAbortController = null;
        activeTempMessageId = null;

        const labeledReply: ChatMessageDto = {
          ...assistantReply,
          modelLabel: getActiveModelLabel(),
        };

        set((state) => ({
          messages: [...state.messages, labeledReply],
          isSending: false,
        }));
      } else {
        // Sandbox studio mode: hit /api/coach/explain directly without a saved gameId
        const explanation = await chatApi.explainPosition(
          currentFen,
          trimmed,
          18,
          controller.signal
        );

        if (activeAbortController !== controller) return;
        activeAbortController = null;
        activeTempMessageId = null;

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
          modelLabel: getActiveModelLabel(),
        };

        set((state) => ({
          messages: [...state.messages, sandboxReply],
          isSending: false,
        }));
      }
    } catch (err: unknown) {
      if (axios.isCancel(err) || (isAxiosError(err) && err.code === 'ERR_CANCELED')) {
        return;
      }

      if (activeAbortController === controller) {
        activeAbortController = null;
        activeTempMessageId = null;
      }

      const isTimeout = isAxiosError(err) && err.code === 'ECONNABORTED';
      const isNetwork =
        isAxiosError(err) && (!err.response || err.message === 'Network Error');
      const status = isAxiosError(err) ? err.response?.status : undefined;
      const message = isTimeout
        ? 'The coach took too long to respond. Try again.'
        : status === 429
        ? 'Rate limit reached. Wait a few seconds and retry.'
        : status === 401 || status === 403
        ? 'Request rejected. Check your sign-in or API key.'
        : isNetwork
        ? "Couldn't reach the coaching server. Check your connection and retry."
        : isAxiosError(err)
        ? err.response?.data?.message || 'Coach request failed. Please retry.'
        : 'Coach request failed. Please retry.';

      set((state) => ({
        isSending: false,
        error: null,
        messages: state.messages.map((m) =>
          m.id === tempId ? { ...m, failedError: message, retryable: true } : m
        ),
      }));
    }
  },

  retryMessage: async (messageId: string, fallbackFen: string) => {
    const target = get().messages.find((m) => m.id === messageId);
    if (!target || get().isSending) return;
    set((state) => ({
      messages: state.messages.filter((m) => m.id !== messageId),
      error: null,
    }));
    await get().sendMessage(target.content, target.moveContextFen || fallbackFen);
  },

  cancelSending: () => {
    const controller = activeAbortController;
    const tempId = activeTempMessageId;
    activeAbortController = null;
    activeTempMessageId = null;

    if (controller) {
      controller.abort();
    }

    set((state) => ({
      isSending: false,
      error: null,
      messages: tempId ? state.messages.filter((m) => m.id !== tempId) : state.messages,
    }));
  },

  clearError: () => set({ error: null }),

  resetChat: () => {
    if (activeAbortController) {
      activeAbortController.abort();
      activeAbortController = null;
      activeTempMessageId = null;
    }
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

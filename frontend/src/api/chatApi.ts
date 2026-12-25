import client from './client';
import {
    ChatMessageDto,
    ChatSessionDto,
    CoachExplanationDto,
    SendMessageRequest,
} from '../types';

export const chatApi = {
    // 1. Get or create a chat session for a game (POST /api/chat/sessions?gameId=...)
    getOrCreateSession: async (gameId: string): Promise<ChatSessionDto> => {
        // Note: 2nd arg is null because there is no @RequestBody, query param goes in 3rd arg
        const response = await client.post<ChatSessionDto>('/chat/sessions', null, {
            params: { gameId },
        });
        return response.data;
    },

    // 2. Fetch past conversation message history for a session (GET /api/chat/sessions/{sessionId}/messages)
    getSessionMessages: async (sessionId: string): Promise<ChatMessageDto[]> => {
        const response = await client.get<ChatMessageDto[]>(`/chat/sessions/${sessionId}/messages`);
        return response.data;
    },

    // 3. Send user question + board FEN to AI coach and get response (POST /api/chat/sessions/{sessionId}/messages)
    sendMessage: async (
        sessionId: string,
        request: SendMessageRequest,
        signal?: AbortSignal
    ): Promise<ChatMessageDto> => {
        const response = await client.post<ChatMessageDto>(
            `/chat/sessions/${sessionId}/messages`,
            request,
            { timeout: 35000, signal }
        );
        return response.data;
    },

    // 4. Stateless single-position explanation for Sandbox mode when no saved game is open (GET /api/coach/explain)
    explainPosition: async (
        fen: string,
        question?: string,
        depth = 18,
        signal?: AbortSignal
    ): Promise<CoachExplanationDto> => {
        const response = await client.get<CoachExplanationDto>('/coach/explain', {
            timeout: 35000,
            signal,
            params: {
                fen,
                depth,
                ...(question ? { question } : {}),
            },
        });
        return response.data;
    },
    // 5. Check whether the server already has a default LLM configured (GET /api/coach/status)
    getLlmStatus: async (): Promise<{ serverConfigured: boolean }> => {
        const response = await client.get<{ serverConfigured: boolean }>('/coach/status');
        return response.data;
    },
};
import axios, { InternalAxiosRequestConfig, AxiosResponse } from 'axios';

// 1. Centralized Axios instance
const client = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api',
    headers: {
        'Content-Type': 'application/json',
    },
});

// 2. Request Interceptor: Injects Bearer token into outgoing HTTP headers (skip public auth routes)
client.interceptors.request.use(
    (config: InternalAxiosRequestConfig): InternalAxiosRequestConfig => {
        const isAuthEndpoint = config.url?.startsWith('/auth/');
        const token = localStorage.getItem('chess_coach_token');
        if (token && !isAuthEndpoint && config.headers) {
            config.headers.Authorization = `Bearer ${token}`;
        }

        // Inject optional BYOK LLM headers on coach/chat requests
        const isLlmEndpoint = config.url?.startsWith('/coach/') || config.url?.startsWith('/chat/');
        if (isLlmEndpoint && config.headers) {
            try {
                const raw = localStorage.getItem('chess_coach_llm_config');
                if (raw) {
                    const parsed = JSON.parse(raw) as { provider?: string; apiKey?: string; model?: string };
                    if (parsed.apiKey && parsed.apiKey.trim()) {
                        config.headers['X-LLM-Provider'] = parsed.provider || 'groq';
                        config.headers['X-LLM-Api-Key'] = parsed.apiKey.trim();
                        if (parsed.model && parsed.model.trim()) {
                            config.headers['X-LLM-Model'] = parsed.model.trim();
                        }
                    }
                }
            } catch {
                // Ignore malformed localStorage value
            }
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// 3. Response Interceptor: Catches 401 Unauthorized globally
client.interceptors.response.use(
    (response: AxiosResponse) => response,
    (error) => {
        if (error.response && error.response.status === 401) {
            localStorage.removeItem('chess_coach_token');
            localStorage.removeItem('chess_coach_user');
            localStorage.removeItem('chess_coach_llm_config');
            if (window.location.pathname !== '/login') {
                window.location.href = '/login';
            }
        }
        return Promise.reject(error);
    }
);

export default client;
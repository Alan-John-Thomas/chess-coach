package com.chesscoach.backend.llm.service;

import com.chesscoach.backend.llm.dto.LlmOverride;
import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.openai.OpenAiChatModel;
import org.springframework.ai.openai.OpenAiChatOptions;
import org.springframework.ai.openai.api.OpenAiApi;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.Map;

@Service
@Slf4j
public class LlmService {

    private record ProviderConfig(String baseUrl, String completionsPath, String defaultModel) {}

    // 1. Fixed allowlist (prevents users from passing arbitrary internal URLs)
    private static final Map<String, ProviderConfig> PROVIDERS = Map.of(
            "groq",       new ProviderConfig("https://api.groq.com/openai", "/v1/chat/completions", "openai/gpt-oss-120b"),
            "gemini",     new ProviderConfig("https://generativelanguage.googleapis.com/v1beta/openai", "/chat/completions", "gemini-3.1-flash-lite"),
            "openrouter", new ProviderConfig("https://openrouter.ai/api", "/v1/chat/completions", "openrouter/free"),
            "openai",     new ProviderConfig("https://api.openai.com", "/v1/chat/completions", "gpt-4o-mini")
    );

    private final ChatModel chatModel;
    private final String defaultProvider;
    private final String serverOpenAiKey;

    public LlmService(
            Map<String, ChatModel> chatModels,
            @Value("${app.llm.provider:ollama}") String provider,
            @Value("${spring.ai.openai.api-key:not-configured}") String serverOpenAiKey
    ) {
        this.defaultProvider = provider;
        this.serverOpenAiKey = serverOpenAiKey;

        String beanName = provider.equalsIgnoreCase("openai")
                ? "openAiChatModel"
                : "ollamaChatModel";

        this.chatModel = chatModels.get(beanName);
        if (this.chatModel == null) {
            throw new IllegalStateException(
                    "Configured LLM bean '" + beanName + "' not found. Available: " + chatModels.keySet()
            );
        }
        log.info("LlmService initialized with provider='{}' (bean='{}')", provider, beanName);
    }

    // 2. Used by GET /api/coach/status
    public boolean isServerConfigured() {
        if (!defaultProvider.equalsIgnoreCase("openai")) {
            return true; // Ollama mode
        }
        return serverOpenAiKey != null
                && !serverOpenAiKey.isBlank()
                && !serverOpenAiKey.equals("not-configured")
                && !serverOpenAiKey.equals("mock-key-for-dev-startup");
    }

    // Keeps existing callers working
    public String generateResponse(String promptText) {
        return generateResponse(promptText, null);
    }

    // 3. Uses user's key if sent, otherwise falls back to server's default chatModel
    public String generateResponse(String promptText, LlmOverride override) {
        ChatModel activeModel = this.chatModel;
        String activeLabel = "server:" + defaultProvider;
        boolean usedDefaultModel = true;
        String providerDisplay = defaultProvider;
        String modelDisplay = "default";

        // build the custom model from user given api-key
        if (override != null && override.hasKey()) {
            String providerKey = (override.provider() == null || override.provider().isBlank())
                    ? "groq"
                    : override.provider().trim().toLowerCase();

            ProviderConfig cfg = PROVIDERS.get(providerKey);
            if (cfg == null) {
                throw new IllegalArgumentException("Unsupported LLM provider: " + providerKey);
            }

            boolean customModelProvided = override.model() != null && !override.model().isBlank();
            String model = customModelProvided
                    ? override.model().trim()
                    : cfg.defaultModel();

            usedDefaultModel = !customModelProvided;
            providerDisplay = providerKey;
            modelDisplay = model;

            activeModel = buildOverrideModel(cfg.baseUrl(), cfg.completionsPath(), override.apiKey().trim(), model);
            activeLabel = "byok:" + providerKey + "/" + model;
        }

        log.info("Sending prompt to LLM [{}] (length: {} chars)", activeLabel, promptText.length());
        try {
            String response = activeModel.call(promptText);
            log.info("Received response from LLM [{}] (length: {} chars)", activeLabel, response.length());
            return response;
        } catch (Exception e) {
            log.error("Error communicating with LLM [{}]", activeLabel, e);
            String msg = e.getMessage() != null ? e.getMessage() : "";
            if (msg.contains("401")) {
                throw new IllegalArgumentException("Invalid API key for " + providerDisplay + ". Check that the selected provider matches your key.");
            }
            if (msg.contains("404")) {
                if (usedDefaultModel) {
                    throw new IllegalArgumentException(
                            "Default model '" + modelDisplay + "' for " + providerDisplay
                                    + " is unavailable or retired. Click Connect LLM and enter a current model ID manually."
                    );
                }
                throw new IllegalArgumentException(
                        "Model '" + modelDisplay + "' was not found for " + providerDisplay
                                + ". Double-check the model ID in Connect LLM."
                );
            }
            if (msg.contains("429")) {
                throw new IllegalArgumentException("Rate limit reached for " + providerDisplay + ". Try again shortly.");
            }
            if (msg.toLowerCase().contains("timed out") || msg.toLowerCase().contains("timeout")) {
                throw new RuntimeException("Request to " + providerDisplay + " timed out after 30s. Please retry.");
            }
            throw new RuntimeException("Failed to generate response from LLM engine", e);
        }
    }

    private ChatModel buildOverrideModel(String baseUrl, String completionsPath, String apiKey, String model) {
        SimpleClientHttpRequestFactory requestFactory = new SimpleClientHttpRequestFactory();
        requestFactory.setConnectTimeout(Duration.ofSeconds(10));
        requestFactory.setReadTimeout(Duration.ofSeconds(30));

        RestClient.Builder restClientBuilder = RestClient.builder()
                .requestFactory(requestFactory);

        OpenAiApi api = OpenAiApi.builder()
                .baseUrl(baseUrl)
                .completionsPath(completionsPath)
                .apiKey(apiKey)
                .restClientBuilder(restClientBuilder)
                .build();

        OpenAiChatOptions options = OpenAiChatOptions.builder()
                .model(model)
                .temperature(0.4)
                .build();

        return OpenAiChatModel.builder()
                .openAiApi(api)
                .defaultOptions(options)
                .build();
    }
}
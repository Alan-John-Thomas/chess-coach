package com.chesscoach.backend.llm.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.Map;

@Service
@Slf4j
public class LlmService {
    //ChatModel is an interface provided by the Spring AI library.
    //Just like Jpa-Repository is Spring's standard tool to talk to any database (PostgreSQL, MySQL, H2), ChatModel is Spring's standard tool to talk to any AI (Ollama, OpenAI, Claude, DeepSeek).
    private final ChatModel chatModel;

    //Constructor
    //spring will auto-inject the required beans in constructor, and ChatModels is a list of beans , hence get auto-injected
    public LlmService(
            Map<String, ChatModel> chatModels,
            @Value("${app.llm.provider:ollama}") String provider
    ) {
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

    public String generateResponse(String promptText) {
        log.info("Sending prompt to LLM (length: {} chars)", promptText.length());

        try {
            String response = chatModel.call(promptText);
            log.info("Received response from LLM (length: {} chars)", response.length());
            return response;
        } catch (Exception e) {
            log.error("Error communicating with LLM service", e);
            throw new RuntimeException("Failed to generate response from LLM engine", e);
        }
    }
}
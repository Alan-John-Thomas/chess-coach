package com.chesscoach.backend.llm.dto;

public record LlmOverride(
        String provider,
        String apiKey,
        String model
) {
    public boolean hasKey(){
        return apiKey!=null && !apiKey.isBlank();
    }
}

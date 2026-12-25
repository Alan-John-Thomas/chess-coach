package com.chesscoach.backend.llm.controller;

import com.chesscoach.backend.llm.dto.CoachExplanationDto;
import com.chesscoach.backend.llm.dto.LlmOverride;
import com.chesscoach.backend.llm.service.CoachService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/coach")
@RequiredArgsConstructor
public class CoachController {
    private final CoachService coachService;
    // for quick analysis
    @GetMapping("/explain")
    public ResponseEntity<CoachExplanationDto> explainPosition(
            @RequestParam String fen,
            @RequestParam(defaultValue = "18") Integer depth,
            @RequestParam(required = false) String question,
            @RequestHeader(value = "X-LLM-Provider", required = false) String llmProvider,
            @RequestHeader(value = "X-LLM-Api-Key", required = false) String llmApiKey,
            @RequestHeader(value = "X-LLM-Model", required = false) String llmModel
    ){
        LlmOverride override = new LlmOverride(llmProvider, llmApiKey, llmModel);
        CoachExplanationDto response = coachService.explainPosition(fen, depth, question, override);
        return ResponseEntity.ok(response);
    }
    // status of llm
    @GetMapping("/status")
    public ResponseEntity<Map<String, Boolean>> status() {
        return ResponseEntity.ok(Map.of("serverConfigured", coachService.isServerConfigured()));
    }
}

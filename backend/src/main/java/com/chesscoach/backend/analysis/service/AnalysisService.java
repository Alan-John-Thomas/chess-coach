package com.chesscoach.backend.analysis.service;

import com.chesscoach.backend.analysis.dto.EvaluationResult;
import com.chesscoach.backend.analysis.engine.StockfishClient;
import com.chesscoach.backend.analysis.entity.PositionCache;
import com.chesscoach.backend.analysis.repository.PositionCacheRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.Arrays;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Slf4j
public class AnalysisService {
    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();

    private final PositionCacheRepository positionCacheRepository;
    private final StockfishClient stockfishClient;

    public EvaluationResult analysePosition(String fen, int depth) {

        // check the database cache for analysis
        Optional<PositionCache> cached = positionCacheRepository.findById(fen);
        if (cached.isPresent()) {
            log.info("Cache HIT for FEN: {}", fen);
            PositionCache cache = cached.get(); // get() captures the optional value since its present.
            return new EvaluationResult(
                    cache.getEvaluation(),
                    cache.getMateInMoves(),
                    cache.getBestMove(),
                    deserializeTopLines(cache.getTopLines())
            );
        }

        // else use the stockfish
        log.info("Cache MISS for FEN: {}. Analyzing with Stockfish at depth {}", fen, depth);
        EvaluationResult result = stockfishClient.evaluatePosition(fen,depth);

        // add data as cache to database (serialize PV string into valid JSON array for PostgreSQL jsonb column)
        PositionCache cache = PositionCache.builder()
                .fen(fen)
                .evaluation(result.centipawns())
                .mateInMoves(result.mateInMoves())
                .bestMove(result.bestMove())
                .topLines(serializeTopLines(result.principalVariation()))
                .build();
        positionCacheRepository.save(cache);

        return result;
    }

    private String serializeTopLines(String principalVariation) {
        if (principalVariation == null || principalVariation.isBlank()) {
            return null;
        }
        try {
            List<String> moves = Arrays.stream(principalVariation.trim().split("\\s+"))
                    .filter(token -> !token.isBlank())
                    .toList();
            return OBJECT_MAPPER.writeValueAsString(moves);
        } catch (Exception e) {
            log.warn("Failed to serialize topLines to JSON: {}", e.getMessage());
            return null;
        }
    }

    private String deserializeTopLines(String topLines) {
        if (topLines == null || topLines.isBlank()) {
            return null;
        }
        String trimmed = topLines.trim();
        if (trimmed.startsWith("[")) {
            try {
                List<String> moves = OBJECT_MAPPER.readValue(trimmed, new TypeReference<>() {});
                return String.join(" ", moves);
            } catch (Exception e) {
                log.warn("Failed to deserialize topLines JSON: {}", e.getMessage());
            }
        }
        return topLines;
    }
}

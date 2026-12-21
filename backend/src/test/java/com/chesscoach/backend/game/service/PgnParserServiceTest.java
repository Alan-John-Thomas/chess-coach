package com.chesscoach.backend.game.service;

import com.chesscoach.backend.game.dto.ParsedGame;
import com.chesscoach.backend.game.exception.InvalidPgnException;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class PgnParserServiceTest {

    private final PgnParserService pgnParserService = new PgnParserService();

    @Test
    void parsePgn_ValidGame_ExtractsMetadataMovesAndFens() {
        String pgn = """
                [Event "Tata Steel"]
                [Date "2024.01.15"]
                [White "Carlsen, M"]
                [Black "Praggnanandhaa"]
                [Result "1-0"]

                1. e4 e5 2. Nf3 Nc6 1-0
                """;

        ParsedGame result = pgnParserService.parsePgn(pgn);

        assertNotNull(result);
        assertEquals("Carlsen, M", result.whitePlayer());
        assertEquals("Praggnanandhaa", result.blackPlayer());
        assertEquals("Tata Steel", result.event());
        assertEquals(LocalDate.of(2024, 1, 15), result.gameDate());
        assertEquals("WHITE_WON", result.result());
        assertEquals(List.of("e2e4", "e7e5", "g1f3", "b8c6"), result.moves());
        assertEquals(5, result.fens().size());
    }

    @Test
    void parsePgn_UnknownDate_ReturnsNullGameDate() {
        String pgn = """
                [Event "Casual Game"]
                [Date "????.??.??"]
                [White "Player A"]
                [Black "Player B"]
                [Result "*"]

                1. d4 d5 *
                """;

        ParsedGame result = pgnParserService.parsePgn(pgn);

        assertNull(result.gameDate());
        assertEquals(List.of("d2d4", "d7d5"), result.moves());
        assertEquals(3, result.fens().size());
    }

    @Test
    void parsePgn_EmptyOrMalformedPgn_ThrowsInvalidPgnException() {
        assertThrows(InvalidPgnException.class, () -> pgnParserService.parsePgn(""));
        assertThrows(InvalidPgnException.class, () -> pgnParserService.parsePgn("1. Zz9 invalid"));
    }
}

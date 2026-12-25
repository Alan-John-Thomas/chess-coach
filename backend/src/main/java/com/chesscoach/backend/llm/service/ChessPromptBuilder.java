package com.chesscoach.backend.llm.service;

import com.chesscoach.backend.analysis.dto.EvaluationResult;
import com.chesscoach.backend.chat.entity.ChatMessage;
import com.chesscoach.backend.chat.entity.MessageRole;
import com.github.bhlangonijr.chesslib.Board;
import com.github.bhlangonijr.chesslib.Side;
import com.github.bhlangonijr.chesslib.move.Move;
import com.github.bhlangonijr.chesslib.move.MoveList;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class ChessPromptBuilder {

    private static final String SYSTEM_CONTEXT = """
            You are a warm, encouraging chess coach talking directly to a player reviewing a position.
            Follow these rules strictly:
            - Tone: Friendly, conversational, and practical — like a supportive club coach sitting beside the player.
            - Length: Keep it crisp and easy to scan (one short opening takeaway, then 2-3 brief bullet points explaining the idea, threats, or plan). Avoid walls of text and avoid stiff section headings like "### Position Review".
            - Accuracy: Base every evaluation and move strictly on the Stockfish data below. The evaluation provided is already normalized to WHITE's perspective (+ favors White, - favors Black). Never contradict it or invert who is better.
            - Notation: Always use standard algebraic notation (SAN) like Nf3, d6, cxd4, O-O. NEVER output raw engine coordinates like d7d6, g1f3, or e2e4.
            - Formatting: Keep formatting clean and minimal (short sentences, simple `- ` bullets, occasional **bold** for key moves).
            """;

    public String buildPrompt(String fen, EvaluationResult evaluation, String userQuestion) {
        return buildChatPrompt(fen, evaluation, List.of(), userQuestion);
    }

    public String buildChatPrompt(
            String fen,
            EvaluationResult evaluation,
            List<ChatMessage> history,
            String userQuestion
    ) {
        StringBuilder prompt = new StringBuilder();
        prompt.append(SYSTEM_CONTEXT).append("\n\n");

        if (history != null && !history.isEmpty()) {
            prompt.append("--- CONVERSATION HISTORY ---\n");
            for (ChatMessage msg : history) {
                String sender = msg.getRole() == MessageRole.USER ? "Player" : "Coach";
                prompt.append(sender).append(": ").append(msg.getContent()).append("\n");
            }
            prompt.append("\n");
        }

        if (fen != null && !fen.isBlank()) {
            String turn = fen.split(" ").length > 1 ? fen.split(" ")[1] : "w";
            boolean blackToMove = "b".equalsIgnoreCase(turn);
            String sideToMove = blackToMove ? "Black" : "White";
            int perspective = blackToMove ? -1 : 1;

            prompt.append("--- CURRENT POSITION DATA ---\n");
            prompt.append("Side to move: ").append(sideToMove).append("\n");
            prompt.append("FEN: ").append(fen).append("\n");

            if (evaluation != null) {
                prompt.append("Stockfish Evaluation (White's perspective): ");
                if (evaluation.mateInMoves() != null) {
                    int whiteMate = evaluation.mateInMoves() * perspective;
                    if (whiteMate == 0) {
                        prompt.append("Checkmate on the board.\n");
                    } else if (whiteMate > 0) {
                        prompt.append("White has forced mate in ").append(Math.abs(whiteMate)).append(".\n");
                    } else {
                        prompt.append("Black has forced mate in ").append(Math.abs(whiteMate)).append(".\n");
                    }
                } else if (evaluation.centipawns() != null) {
                    // Stockfish reports from side-to-move POV; convert to White's POV to match the eval bar
                    double whiteEval = evaluation.centipawns() * perspective;
                    prompt.append(String.format("%+.2f", whiteEval));
                    if (Math.abs(whiteEval) < 0.3) {
                        prompt.append(" (roughly equal)\n");
                    } else if (whiteEval > 0) {
                        prompt.append(" (White is better)\n");
                    } else {
                        prompt.append(" (Black is better)\n");
                    }
                }

                String bestMoveSan = convertUciToSan(fen, evaluation.bestMove());
                if (bestMoveSan != null) {
                    prompt.append("Best Move for ").append(sideToMove).append(": ").append(bestMoveSan).append("\n");
                }

                String pvSan = convertPvToSan(fen, evaluation.principalVariation(), 8);
                if (pvSan != null && !pvSan.isBlank()) {
                    prompt.append("Main Engine Line (SAN): ").append(pvSan).append("\n");
                }
            }
            prompt.append("\n");
        }

        prompt.append("--- PLAYER'S QUESTION ---\n");
        prompt.append(userQuestion).append("\n");
        return prompt.toString();
    }

    private String convertUciToSan(String fen, String uci) {
        if (uci == null || uci.isBlank() || "(none)".equalsIgnoreCase(uci.trim())) {
            return null;
        }
        return convertPvToSan(fen, uci.trim(), 1);
    }

    private String convertPvToSan(String fen, String pv, int maxMoves) {
        if (pv == null || pv.isBlank()) {
            return null;
        }
        try {
            Board board = new Board();
            board.loadFromFen(fen);
            MoveList list = new MoveList(fen);

            String[] tokens = pv.trim().split("\\s+");
            int limit = Math.min(tokens.length, maxMoves);
            for (int i = 0; i < limit; i++) {
                String token = tokens[i];
                if (token.length() < 4 || "(none)".equalsIgnoreCase(token)) break;
                Side side = board.getSideToMove();
                Move move = new Move(token, side);
                if (!board.legalMoves().contains(move)) break;
                list.add(move);
                board.doMove(move);
            }
            return list.isEmpty() ? null : list.toSanWithMoveNumbers().trim();
        } catch (Exception e) {
            return null;
        }
    }
}

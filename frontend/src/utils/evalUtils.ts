import { Chess } from 'chess.js';
import { EvaluationResult } from '../types';

export interface NormalizedEval {
  whitePawns: number | null;
  whiteMate: number | null;
  whiteWinPercent: number; // 0 to 100
  label: string;           // e.g. "+1.4", "-0.3", "M3", "0.0", "#"
}

export type MoveClassification =
  | 'BEST'
  | 'EXCELLENT'
  | 'GOOD'
  | 'INACCURACY'
  | 'MISTAKE'
  | 'BLUNDER';

export function normalizeEval(
  evaluation: EvaluationResult | null,
  fen: string
): NormalizedEval {
  if (!evaluation) {
    return {
      whitePawns: 0,
      whiteMate: null,
      whiteWinPercent: 50,
      label: '0.0',
    };
  }

  const turn = fen.split(' ')[1] || 'w';
  const perspective = turn === 'b' ? -1 : 1;

  // Handle forced mate
  if (evaluation.mateInMoves !== null) {
    // mateInMoves === 0 means the side to move is already checkmated
    if (evaluation.mateInMoves === 0) {
      const whiteWon = turn === 'b';
      return {
        whitePawns: null,
        whiteMate: 0,
        whiteWinPercent: whiteWon ? 100 : 0,
        label: '#',
      };
    }

    const whiteMate = evaluation.mateInMoves * perspective;
    const isWhiteWinning = whiteMate > 0;
    return {
      whitePawns: null,
      whiteMate,
      whiteWinPercent: isWhiteWinning ? 100 : 0,
      label: `M${Math.abs(whiteMate)}`,
    };
  }

  // Handle centipawn evaluation (backend stores pawns, e.g. cp / 100.0)
  const rawPawns = evaluation.centipawns ?? 0;
  const whitePawns = rawPawns * perspective;

  const sigmoid = 50 + 50 * (2 / (1 + Math.exp(-0.368208 * whitePawns)) - 1);
  const clamped = Math.max(3, Math.min(97, sigmoid));

  const absStr = Math.abs(whitePawns).toFixed(1);
  const label =
    Math.abs(whitePawns) < 0.05
      ? '0.0'
      : whitePawns > 0
      ? `+${absStr}`
      : `-${absStr}`;

  return {
    whitePawns,
    whiteMate: null,
    whiteWinPercent: clamped,
    label,
  };
}

export function uciToSan(fen: string, uciMove: string | null): string | null {
  if (!uciMove || uciMove.length < 4 || uciMove === '(none)') return null;
  try {
    const chess = new Chess(fen);
    const move = chess.move({
      from: uciMove.slice(0, 2),
      to: uciMove.slice(2, 4),
      promotion: uciMove.length > 4 ? uciMove[4] : undefined,
    });
    return move ? move.san : null;
  } catch {
    return null;
  }
}

export function uciLineToSan(
  fen: string,
  pv: string | null,
  maxMoves = 6
): string[] {
  if (!pv) return [];
  const uciMoves = pv.trim().split(/\s+/).slice(0, maxMoves);
  const sanMoves: string[] = [];

  try {
    const chess = new Chess(fen);
    for (const uci of uciMoves) {
      if (uci.length < 4) break;
      const move = chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : undefined,
      });
      if (!move) break;
      sanMoves.push(move.san);
    }
  } catch {
    return sanMoves;
  }

  return sanMoves;
}

export function classifyMove(
  prevEval: EvaluationResult | undefined,
  prevFen: string | undefined,
  currEval: EvaluationResult | undefined,
  currFen: string | undefined,
  playedMove: string | undefined
): MoveClassification | null {
  if (!prevEval || !prevFen || !currEval || !currFen || !playedMove) {
    return null;
  }

  // Backend PgnParserService emits LAN (e.g. "e2e4") while chess.js emits SAN (e.g. "e4")
  const bestSan = uciToSan(prevFen, prevEval.bestMove);
  if (prevEval.bestMove === playedMove || (bestSan && bestSan === playedMove)) {
    return 'BEST';
  }

  const prevNorm = normalizeEval(prevEval, prevFen);
  const currNorm = normalizeEval(currEval, currFen);
  const prevTurn = prevFen.split(' ')[1] || 'w';

  const winLoss =
    prevTurn === 'w'
      ? prevNorm.whiteWinPercent - currNorm.whiteWinPercent
      : currNorm.whiteWinPercent - prevNorm.whiteWinPercent;

  if (winLoss <= 1.0) return 'BEST';
  if (winLoss <= 2.5) return 'EXCELLENT';
  if (winLoss <= 5.0) return 'GOOD';
  if (winLoss <= 10.0) return 'INACCURACY';
  if (winLoss <= 20.0) return 'MISTAKE';
  return 'BLUNDER';
}

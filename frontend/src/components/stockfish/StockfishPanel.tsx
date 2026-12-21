import { useMemo } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { useAnalysisStore } from '../../store/useAnalysisStore';
import {
  classifyMove,
  normalizeEval,
  uciLineToSan,
  uciToSan,
} from '../../utils/evalUtils';
import { toSanMove } from '../../utils/formatters';
import MoveClassBadge from './MoveClassBadge';

export default function StockfishPanel() {
  const moves = useGameStore((state) => state.moves);
  const fens = useGameStore((state) => state.fens);
  const currentMoveIndex = useGameStore((state) => state.currentMoveIndex);
  const currentFen = useGameStore((state) => state.currentFen);
  const activeVariation = useGameStore((state) => state.activeVariation);
  const goToMove = useGameStore((state) => state.goToMove);

  const displayedFen = activeVariation
    ? activeVariation.fens[activeVariation.stepIndex] || currentFen
    : currentFen;

  const analysesByFen = useAnalysisStore((state) => state.analysesByFen);
  const currentAnalysis = useAnalysisStore((state) => state.currentAnalysis);
  const isAnalyzing = useAnalysisStore((state) => state.isAnalyzing);
  const error = useAnalysisStore((state) => state.error);
  const analyzePosition = useAnalysisStore((state) => state.analyzePosition);

  const normalized = useMemo(
    () => normalizeEval(currentAnalysis, displayedFen),
    [currentAnalysis, displayedFen]
  );

  const sanMoves = useMemo(
    () => moves.map((m, idx) => toSanMove(fens[idx], m)),
    [moves, fens]
  );

  const currentClassification = useMemo(() => {
    if (activeVariation || currentMoveIndex < 0) return null;
    const prevFen = fens[currentMoveIndex];
    const currFen = fens[currentMoveIndex + 1];
    return classifyMove(
      analysesByFen[prevFen],
      prevFen,
      analysesByFen[currFen],
      currFen,
      moves[currentMoveIndex]
    );
  }, [activeVariation, currentMoveIndex, fens, moves, analysesByFen]);

  const bestMoveSan = useMemo(
    () => uciToSan(displayedFen, currentAnalysis?.bestMove ?? null),
    [displayedFen, currentAnalysis]
  );

  const pvMoves = useMemo(
    () => uciLineToSan(displayedFen, currentAnalysis?.principalVariation ?? null, 6),
    [displayedFen, currentAnalysis]
  );

  const moveRows = useMemo(() => {
    const rows: Array<{
      moveNumber: number;
      whiteIndex: number;
      white: string;
      whiteRaw: string;
      blackIndex: number | null;
      black: string | null;
      blackRaw: string | null;
    }> = [];

    for (let i = 0; i < moves.length; i += 2) {
      rows.push({
        moveNumber: Math.floor(i / 2) + 1,
        whiteIndex: i,
        white: sanMoves[i],
        whiteRaw: moves[i],
        blackIndex: i + 1 < moves.length ? i + 1 : null,
        black: i + 1 < moves.length ? sanMoves[i + 1] : null,
        blackRaw: i + 1 < moves.length ? moves[i + 1] : null,
      });
    }
    return rows;
  }, [moves, sanMoves]);

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Compact Engine Evaluation Header */}
      <div className="px-4 py-3.5 border-b border-line shrink-0 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-baseline gap-2.5 min-w-0">
            <span
              className={`font-mono text-xl font-semibold tracking-tight tabular-nums ${
                normalized.whiteWinPercent >= 50 ? 'text-board-light' : 'text-peach-soft'
              }`}
            >
              {isAnalyzing ? '…' : normalized.label}
            </span>
            <span className="text-xs text-ivory-muted truncate">
              {currentMoveIndex >= 0
                ? `${Math.floor(currentMoveIndex / 2) + 1}${
                    currentMoveIndex % 2 === 0 ? '.' : '...'
                  } ${sanMoves[currentMoveIndex]}`
                : 'Initial position'}
            </span>
          </div>

          <MoveClassBadge classification={currentClassification} />
        </div>

        <div className="flex items-baseline justify-between gap-3 text-xs">
          <span className="text-ivory-faint shrink-0">Best move</span>
          <span className="font-mono font-semibold text-mint">
            {isAnalyzing ? '…' : bestMoveSan || '—'}
          </span>
        </div>

        {pvMoves.length > 0 && !isAnalyzing && (
          <div
            className="text-[11px] font-mono text-ivory-faint truncate tabular-nums"
            title={pvMoves.join(' ')}
          >
            {pvMoves.join(' ')}
          </div>
        )}

        {error && (
          <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-peach-soft">
            <span className="truncate" title={error}>
              Engine unavailable
            </span>
            <button
              type="button"
              onClick={() => analyzePosition(displayedFen)}
              className="shrink-0 underline underline-offset-2 hover:text-ivory cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}
      </div>

      {/* Move Ledger Header */}
      <div className="px-4 py-2 border-b border-line flex items-center justify-between text-[11px] text-ivory-faint shrink-0">
        <span className="uppercase tracking-[0.1em] font-medium">Moves</span>
        <span className="font-mono tabular-nums">{moveRows.length}</span>
      </div>

      {/* Scrollable Two-Column SAN Ledger */}
      <div className="flex-1 overflow-y-auto py-1.5">
        {moveRows.length === 0 ? (
          <div className="h-full flex items-center justify-center text-center px-6 text-ivory-faint text-xs leading-relaxed">
            Play a move on the board or open a saved game to view move history.
          </div>
        ) : (
          <div className="divide-y divide-line/40">
            {moveRows.map((row) => {
              const whiteClass = classifyMove(
                analysesByFen[fens[row.whiteIndex]],
                fens[row.whiteIndex],
                analysesByFen[fens[row.whiteIndex + 1]],
                fens[row.whiteIndex + 1],
                row.whiteRaw
              );

              const blackClass =
                row.blackIndex !== null && row.blackRaw !== null
                  ? classifyMove(
                      analysesByFen[fens[row.blackIndex]],
                      fens[row.blackIndex],
                      analysesByFen[fens[row.blackIndex + 1]],
                      fens[row.blackIndex + 1],
                      row.blackRaw
                    )
                  : null;

              return (
                <div
                  key={row.moveNumber}
                  className="grid grid-cols-12 items-center text-[13px] font-mono tabular-nums px-2"
                >
                  <span className="col-span-2 pl-2 py-1 text-[11px] text-ivory-faint select-none">
                    {row.moveNumber}.
                  </span>

                  <button
                    type="button"
                    onClick={() => goToMove(row.whiteIndex)}
                    className={`col-span-5 flex items-center justify-between px-2.5 py-1 rounded-[3px] text-left transition cursor-pointer ${
                      currentMoveIndex === row.whiteIndex
                        ? 'bg-mint/18 text-ivory font-semibold'
                        : 'text-ivory/85 hover:bg-surface'
                    }`}
                  >
                    <span>{row.white}</span>
                    <MoveClassBadge classification={whiteClass} compact />
                  </button>

                  {row.blackIndex !== null && row.black !== null ? (
                    <button
                      type="button"
                      onClick={() => goToMove(row.blackIndex!)}
                      className={`col-span-5 flex items-center justify-between px-2.5 py-1 rounded-[3px] text-left transition cursor-pointer ${
                        currentMoveIndex === row.blackIndex
                          ? 'bg-mint/18 text-ivory font-semibold'
                          : 'text-ivory/85 hover:bg-surface'
                      }`}
                    >
                      <span>{row.black}</span>
                      <MoveClassBadge classification={blackClass} compact />
                    </button>
                  ) : (
                    <div className="col-span-5" />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

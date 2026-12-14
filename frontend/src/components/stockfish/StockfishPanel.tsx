import { useMemo } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { useAnalysisStore } from '../../store/useAnalysisStore';
import {
  classifyMove,
  normalizeEval,
  uciLineToSan,
  uciToSan,
} from '../../utils/evalUtils';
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

  // Classification requires comparing position BEFORE the move vs AFTER the move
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

  // Group flat SAN array into [ { moveNumber, whiteIndex, white, blackIndex, black } ]
  const moveRows = useMemo(() => {
    const rows: Array<{
      moveNumber: number;
      whiteIndex: number;
      white: string;
      blackIndex: number | null;
      black: string | null;
    }> = [];

    for (let i = 0; i < moves.length; i += 2) {
      rows.push({
        moveNumber: Math.floor(i / 2) + 1,
        whiteIndex: i,
        white: moves[i],
        blackIndex: i + 1 < moves.length ? i + 1 : null,
        black: i + 1 < moves.length ? moves[i + 1] : null,
      });
    }
    return rows;
  }, [moves]);

  return (
    <div className="flex flex-col h-full min-h-0 gap-3">
      {/* 1. Engine Score & Current Move Classification */}
      <div className="bg-surface border border-white/10 rounded-xl p-3 flex flex-col gap-2 shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span
              className={`font-mono text-lg font-bold px-2 py-0.5 rounded-md border ${
                normalized.whiteWinPercent >= 50
                  ? 'bg-white text-[#11131A] border-white/20'
                  : 'bg-[#1A1D26] text-white border-white/15'
              }`}
            >
              {isAnalyzing ? '...' : normalized.label}
            </span>

            {currentMoveIndex >= 0 ? (
              <span className="text-sm font-semibold text-white/90 font-mono">
                {Math.floor(currentMoveIndex / 2) + 1}
                {currentMoveIndex % 2 === 0 ? '.' : '...'} {moves[currentMoveIndex]}
              </span>
            ) : (
              <span className="text-xs font-medium text-white/50">
                Starting Position
              </span>
            )}
          </div>

          <MoveClassBadge classification={currentClassification} />
        </div>

        {/* Best Move & Engine Continuation (PV) */}
        <div className="pt-2 border-t border-white/5 text-xs space-y-1">
          <div className="flex items-center justify-between text-white/70">
            <span className="text-white/40 font-medium">Best Move</span>
            <span className="font-mono font-semibold text-emerald-400">
              {isAnalyzing ? 'Calculating...' : bestMoveSan || '—'}
            </span>
          </div>

          {pvMoves.length > 0 && !isAnalyzing && (
            <div className="text-[11px] text-white/50 font-mono truncate" title={pvMoves.join(' ')}>
              Line: {pvMoves.join(' ')}
            </div>
          )}
        </div>

        {/* Non-blocking Error Banner when Backend / Stockfish is Offline */}
        {error && (
          <div className="mt-1 flex items-center justify-between gap-2 rounded-lg bg-rose-500/10 border border-rose-500/20 px-2.5 py-1.5 text-[11px] text-rose-300">
            <span className="truncate" title={error}>
              Engine offline: {error}
            </span>
            <button
              onClick={() => analyzePosition(displayedFen)}
              className="shrink-0 px-2 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-medium cursor-pointer transition"
            >
              Retry
            </button>
          </div>
        )}
      </div>

      {/* 2. Interactive Scrollable Move History */}
      <div className="flex-1 min-h-0 bg-surface/40 border border-white/10 rounded-xl flex flex-col overflow-hidden">
        <div className="px-3 py-2 border-b border-white/5 flex items-center justify-between shrink-0">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-white/40">
            Move List
          </span>
          <span className="text-[11px] font-mono text-white/40">
            {moves.length} {moves.length === 1 ? 'ply' : 'plies'}
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {moveRows.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 text-white/35 text-xs">
              Play a move on the board or load a game from My Games to begin engine analysis.
            </div>
          ) : (
            moveRows.map((row) => {
              const whiteClass = classifyMove(
                analysesByFen[fens[row.whiteIndex]],
                fens[row.whiteIndex],
                analysesByFen[fens[row.whiteIndex + 1]],
                fens[row.whiteIndex + 1],
                row.white
              );

              const blackClass =
                row.blackIndex !== null && row.black !== null
                  ? classifyMove(
                      analysesByFen[fens[row.blackIndex]],
                      fens[row.blackIndex],
                      analysesByFen[fens[row.blackIndex + 1]],
                      fens[row.blackIndex + 1],
                      row.black
                    )
                  : null;

              return (
                <div
                  key={row.moveNumber}
                  className="grid grid-cols-12 items-center text-xs font-mono rounded-md overflow-hidden"
                >
                  <span className="col-span-2 px-2 py-1 text-white/35 select-none">
                    {row.moveNumber}.
                  </span>

                  <button
                    onClick={() => goToMove(row.whiteIndex)}
                    className={`col-span-5 flex items-center justify-between px-2 py-1 rounded text-left transition cursor-pointer ${
                      currentMoveIndex === row.whiteIndex
                        ? 'bg-blue-500/25 text-white font-semibold'
                        : 'text-white/80 hover:bg-white/5'
                    }`}
                  >
                    <span>{row.white}</span>
                    <MoveClassBadge classification={whiteClass} compact />
                  </button>

                  {row.blackIndex !== null && row.black !== null ? (
                    <button
                      onClick={() => goToMove(row.blackIndex!)}
                      className={`col-span-5 flex items-center justify-between px-2 py-1 rounded text-left transition cursor-pointer ${
                        currentMoveIndex === row.blackIndex
                          ? 'bg-blue-500/25 text-white font-semibold'
                          : 'text-white/80 hover:bg-white/5'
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
            })
          )}
        </div>
      </div>
    </div>
  );
}

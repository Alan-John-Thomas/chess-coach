import { useEffect, useMemo, useRef, useState } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { useAnalysisStore } from '../../store/useAnalysisStore';
import {
  MoveClassification,
  classifyMove,
  normalizeEval,
  uciLineToSan,
  uciToSan,
} from '../../utils/evalUtils';
import { formatPlayerName, formatResultLabel, toSanMove } from '../../utils/formatters';
import MoveClassBadge from './MoveClassBadge';

export default function StockfishPanel() {
  const moves = useGameStore((state) => state.moves);
  const fens = useGameStore((state) => state.fens);
  const currentGame = useGameStore((state) => state.currentGame);
  const orientation = useGameStore((state) => state.orientation);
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

  const [isScanning, setIsScanning] = useState(false);
  const [scanNote, setScanNote] = useState<string | null>(null);
  const stopScanRef = useRef(false);

  // Stop background scan if game changes / unmounts
  useEffect(() => {
    stopScanRef.current = true;
    setIsScanning(false);
    setScanNote(null);
    return () => {
      stopScanRef.current = true;
    };
  }, [fens[0], moves.length]);

  const normalized = useMemo(
    () => normalizeEval(currentAnalysis, displayedFen),
    [currentAnalysis, displayedFen]
  );

  const sanMoves = useMemo(
    () => moves.map((m, idx) => toSanMove(fens[idx], m)),
    [moves, fens]
  );

  const classifications = useMemo<Array<MoveClassification | null>>(
    () =>
      moves.map((rawMove, idx) =>
        classifyMove(
          analysesByFen[fens[idx]],
          fens[idx],
          analysesByFen[fens[idx + 1]],
          fens[idx + 1],
          rawMove
        )
      ),
    [moves, fens, analysesByFen]
  );

  const currentClassification =
    !activeVariation && currentMoveIndex >= 0 ? classifications[currentMoveIndex] ?? null : null;

  // Compute eval swing delta for the active move (e.g. "-0.8")
  const activeDeltaLabel = useMemo(() => {
    if (activeVariation || currentMoveIndex < 0) return null;
    const prevEval = analysesByFen[fens[currentMoveIndex]];
    const currEval = analysesByFen[fens[currentMoveIndex + 1]];
    if (!prevEval || !currEval) return null;
    const prevNorm = normalizeEval(prevEval, fens[currentMoveIndex]);
    const currNorm = normalizeEval(currEval, fens[currentMoveIndex + 1]);
    if (prevNorm.whitePawns === null || currNorm.whitePawns === null) return null;
    const diff = currNorm.whitePawns - prevNorm.whitePawns;
    if (Math.abs(diff) < 0.05) return '0.0';
    return diff > 0 ? `+${diff.toFixed(1)}` : diff.toFixed(1);
  }, [activeVariation, currentMoveIndex, fens, analysesByFen]);

  const classCounts = useMemo(() => {
    const counts = { BEST: 0, GOOD: 0, INACCURACY: 0, MISTAKE: 0, BLUNDER: 0 };
    for (const c of classifications) {
      if (c === 'BEST' || c === 'EXCELLENT') counts.BEST++;
      else if (c === 'GOOD') counts.GOOD++;
      else if (c === 'INACCURACY') counts.INACCURACY++;
      else if (c === 'MISTAKE') counts.MISTAKE++;
      else if (c === 'BLUNDER') counts.BLUNDER++;
    }
    return counts;
  }, [classifications]);

  const uncachedCount = useMemo(
    () => fens.filter((f) => !analysesByFen[f]).length,
    [fens, analysesByFen]
  );

  // Rate-limit-aware sequential review of up to 14 positions per click (respects 20 req / 60s backend limit)
  const handleScanMoves = async () => {
    if (isScanning) {
      stopScanRef.current = true;
      setIsScanning(false);
      return;
    }

    stopScanRef.current = false;
    setIsScanning(true);
    setScanNote(null);

    const targets = fens.filter((f) => !useAnalysisStore.getState().analysesByFen[f]).slice(0, 14);
    if (targets.length === 0) {
      setIsScanning(false);
      setScanNote('All moves reviewed');
      return;
    }

    let scanned = 0;
    for (const targetFen of targets) {
      if (stopScanRef.current) break;
      await analyzePosition(targetFen);
      scanned++;
      const latestErr = useAnalysisStore.getState().error;
      if (latestErr && latestErr.includes('429')) {
        setScanNote(`Paused (rate limit) after ${scanned}`);
        break;
      }
      setScanNote(`Reviewed ${scanned}/${targets.length}`);
    }

    // Always restore active board evaluation from cache after scanning
    const currentBoardFen = useGameStore.getState().activeVariation
      ? useGameStore.getState().activeVariation!.fens[
          useGameStore.getState().activeVariation!.stepIndex
        ] || useGameStore.getState().currentFen
      : useGameStore.getState().currentFen;
    if (useAnalysisStore.getState().analysesByFen[currentBoardFen]) {
      await analyzePosition(currentBoardFen);
    }

    setIsScanning(false);
  };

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
      blackIndex: number | null;
      black: string | null;
    }> = [];

    for (let i = 0; i < moves.length; i += 2) {
      rows.push({
        moveNumber: Math.floor(i / 2) + 1,
        whiteIndex: i,
        white: sanMoves[i],
        blackIndex: i + 1 < moves.length ? i + 1 : null,
        black: i + 1 < moves.length ? sanMoves[i + 1] : null,
      });
    }
    return rows;
  }, [moves, sanMoves]);

  const anyAnnotated =
    classCounts.BEST + classCounts.INACCURACY + classCounts.MISTAKE + classCounts.BLUNDER > 0;

  const activeTurn = (displayedFen.split(' ')[1] || 'w') as 'w' | 'b';
  const topColor: 'w' | 'b' = orientation === 'white' ? 'b' : 'w';
  const bottomColor: 'w' | 'b' = orientation === 'white' ? 'w' : 'b';
  const playerName = (c: 'w' | 'b') =>
    c === 'b'
      ? formatPlayerName(currentGame?.blackPlayer, 'Black')
      : formatPlayerName(currentGame?.whitePlayer, 'White');
  const latestMove = (c: 'w' | 'b') => {
    for (let i = currentMoveIndex; i >= 0; i--) {
      if ((i % 2 === 0 ? 'w' : 'b') === c) {
        const mvNo = Math.floor(i / 2) + 1;
        return `${mvNo}${c === 'w' ? '.' : '...'} ${sanMoves[i]}`;
      }
    }
    return '';
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* 0. Compact Match & Players Card (freed vertical space around board) */}
      <div className="px-3.5 py-2.5 border-b border-line shrink-0 space-y-1.5 bg-obsidian/30">
        {[topColor, bottomColor].map((c) => {
          const isTurn = activeTurn === c;
          const mv = latestMove(c);
          return (
            <div key={c} className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className={`w-6 h-6 rounded-[4px] flex items-center justify-center overflow-hidden shrink-0 ${
                    c === 'b' ? 'bg-peach' : 'bg-board-light'
                  }`}
                >
                  <img
                    src={c === 'b' ? '/pieces/bN.png' : '/pieces/wN.png'}
                    alt={c === 'b' ? 'Black' : 'White'}
                    className="w-5 h-5 object-contain"
                  />
                </div>
                <span className="font-display text-[14px] font-medium text-ivory truncate leading-none">
                  {playerName(c)}
                </span>
                {isTurn && (
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-accent shrink-0"
                    title="To move"
                  />
                )}
              </div>
              {mv && (
                <span className="font-mono text-[11px] text-ivory-muted shrink-0 tabular-nums">
                  {mv}
                </span>
              )}
            </div>
          );
        })}

        {currentGame && (
          <div className="pt-1 flex items-center justify-between gap-2 text-[10px] text-ivory-faint font-mono">
            <span className="truncate font-sans">
              {currentGame.event || 'Saved game'}
              {currentGame.gameDate ? ` · ${currentGame.gameDate}` : ''}
            </span>
            <span className="shrink-0 px-1.5 py-0.2 rounded bg-surface border border-line text-ivory-muted tabular-nums">
              {formatResultLabel(currentGame.result)}
            </span>
          </div>
        )}
      </div>

      {/* 1. Primary Evaluation Card */}
      <div className="px-4 py-3.5 border-b border-line shrink-0 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`font-mono text-base font-semibold tracking-tight tabular-nums px-2 py-0.5 rounded-[4px] border shrink-0 ${
                normalized.whiteWinPercent >= 50
                  ? 'bg-board-light text-[#15181f] border-board-light'
                  : 'bg-surface text-ivory border-line-strong'
              }`}
            >
              {isAnalyzing ? '…' : normalized.label}
            </span>
            <div className="min-w-0">
              <div className="text-xs font-medium text-ivory truncate">
                {currentMoveIndex >= 0
                  ? `${Math.floor(currentMoveIndex / 2) + 1}${
                      currentMoveIndex % 2 === 0 ? '.' : '...'
                    } ${sanMoves[currentMoveIndex]}`
                  : 'Initial position'}
              </div>
              {activeDeltaLabel && (
                <div className="text-[10px] font-mono text-ivory-faint tabular-nums">
                  Swing {activeDeltaLabel}
                </div>
              )}
            </div>
          </div>

          <MoveClassBadge classification={currentClassification} />
        </div>

        <div className="flex items-baseline justify-between gap-3 text-xs pt-0.5">
          <span className="text-ivory-faint shrink-0">Best move</span>
          <span className="font-mono font-semibold text-accent-soft">
            {isAnalyzing ? '…' : bestMoveSan || '—'}
          </span>
        </div>

        {pvMoves.length > 0 && !isAnalyzing && (
          <div
            className="text-[11px] font-mono text-ivory-faint truncate tabular-nums bg-obsidian/55 border border-line px-2 py-1 rounded-[4px]"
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

      {/* 2. Chess.com-style Annotation Summary Counts + Scan Trigger */}
      {moves.length > 0 && (
        <div className="px-4 py-2 border-b border-line flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 text-[10px] font-mono tabular-nums">
            <span className="inline-flex items-center gap-1 text-[#8ed079]" title="Best / Excellent">
              <span className="w-2 h-2 rounded-full bg-[#5c9c49]" />
              {classCounts.BEST}
            </span>
            <span className="inline-flex items-center gap-1 text-[#a8c69c]" title="Good">
              <span className="w-2 h-2 rounded-full bg-[#7fa072]" />
              {classCounts.GOOD}
            </span>
            <span className="inline-flex items-center gap-1 text-[#f0c969]" title="Inaccuracies">
              <span className="w-2 h-2 rounded-full bg-[#e6b84c]" />
              {classCounts.INACCURACY}
            </span>
            <span className="inline-flex items-center gap-1 text-[#f2a35d]" title="Mistakes">
              <span className="w-2 h-2 rounded-full bg-[#e58a3c]" />
              {classCounts.MISTAKE}
            </span>
            <span className="inline-flex items-center gap-1 text-[#f27878]" title="Blunders">
              <span className="w-2 h-2 rounded-full bg-[#d94848]" />
              {classCounts.BLUNDER}
            </span>
          </div>

          <button
            type="button"
            onClick={() => void handleScanMoves()}
            disabled={uncachedCount === 0 && !isScanning}
            className="text-[10px] font-medium px-2 py-0.5 rounded border border-line-strong bg-surface hover:bg-surface-hover text-ivory-muted hover:text-ivory transition cursor-pointer disabled:opacity-40 disabled:cursor-default shrink-0"
            title={
              isScanning
                ? 'Stop scanning'
                : 'Analyze up to 14 uncached positions (respects rate limit)'
            }
          >
            {isScanning ? 'Stop' : uncachedCount === 0 ? 'Reviewed' : 'Scan'}
          </button>
        </div>
      )}

      {scanNote && (
        <div className="px-4 py-1 border-b border-line text-[10px] font-mono text-ivory-faint bg-obsidian/40 shrink-0">
          {scanNote}
        </div>
      )}

      {/* 4. Move Ledger Header */}
      <div className="px-4 py-2 border-b border-line flex items-center justify-between text-[10px] text-ivory-faint shrink-0">
        <span className="uppercase tracking-[0.1em] font-medium">
          Moves {anyAnnotated ? '· Annotated' : ''}
        </span>
        <span className="font-mono tabular-nums">
          {moveRows.length} {moveRows.length === 1 ? 'move' : 'moves'} · {moves.length} {moves.length === 1 ? 'ply' : 'plies'}
        </span>
      </div>

      {/* 5. Scrollable Chess.com-Style Annotated SAN Ledger */}
      <div className="flex-1 overflow-y-auto py-1">
        {moveRows.length === 0 ? (
          <div className="h-full flex items-center justify-center text-center px-6 text-ivory-faint text-xs leading-relaxed">
            Play a move on the board or open a saved game to view move history.
          </div>
        ) : (
          <div>
            {moveRows.map((row, rowIdx) => {
              const whiteClass = classifications[row.whiteIndex] ?? null;
              const blackClass =
                row.blackIndex !== null ? classifications[row.blackIndex] ?? null : null;

              return (
                <div
                  key={row.moveNumber}
                  className={`grid grid-cols-12 items-center text-[13px] font-mono tabular-nums px-2 py-[2px] ${
                    rowIdx % 2 === 1 ? 'bg-white/[0.018]' : ''
                  }`}
                >
                  <span className="col-span-2 pl-2 py-1 text-[11px] text-ivory-faint select-none">
                    {row.moveNumber}.
                  </span>

                  <button
                    type="button"
                    onClick={() => goToMove(row.whiteIndex)}
                    className={`col-span-5 flex items-center justify-between gap-1 px-2 py-1 rounded-[4px] text-left transition cursor-pointer ${
                      currentMoveIndex === row.whiteIndex
                        ? 'bg-accent/20 text-ivory font-semibold ring-1 ring-inset ring-accent/45'
                        : 'text-ivory/85 hover:bg-surface'
                    }`}
                  >
                    <span className="truncate">{row.white}</span>
                    <MoveClassBadge classification={whiteClass} compact />
                  </button>

                  {row.blackIndex !== null && row.black !== null ? (
                    <button
                      type="button"
                      onClick={() => goToMove(row.blackIndex!)}
                      className={`col-span-5 flex items-center justify-between gap-1 px-2 py-1 rounded-[4px] text-left transition cursor-pointer ${
                        currentMoveIndex === row.blackIndex
                          ? 'bg-accent/20 text-ivory font-semibold ring-1 ring-inset ring-accent/45'
                          : 'text-ivory/85 hover:bg-surface'
                      }`}
                    >
                      <span className="truncate">{row.black}</span>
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
